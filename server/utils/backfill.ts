import { eq } from 'drizzle-orm'
import { useDb } from '../db'
import { users, type User } from '../db/schema'
import {
  listAthleteActivities,
  syncActivity,
  StravaRateLimitError,
  StravaUnauthorizedError,
} from './strava'

const RATE_LIMIT_DELAY_MS = 1000
const PAGE_SIZE = 100

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface BackfillResult {
  total: number
  failed: number
}

export interface BackfillHooks {
  onPage?: (page: number, count: number) => void
  onProgress?: (synced: number) => void
}

function parsePair(value: string | null | undefined): [string, string] | null {
  if (!value) return null
  const [shortTerm, daily] = value.split(',').map((s) => s.trim())
  if (!shortTerm || !daily) return null
  return [shortTerm, daily]
}

function describeQuota(label: string, usage: string | null | undefined, limit: string | null | undefined): string | null {
  const u = parsePair(usage)
  const l = parsePair(limit)
  if (!u || !l) return null
  return `${label} : ${u[0]}/${l[0]} (15 min) — ${u[1]}/${l[1]} (jour)`
}

function describeRateLimit(err: StravaRateLimitError): string {
  const parts = ['Strava a renvoyé un 429 (quota dépassé).']

  const readLine = describeQuota('Lectures', err.readUsage, err.readLimit)
  if (readLine) parts.push(readLine + '.')

  const globalLine = describeQuota('Global', err.usage, err.limit)
  if (globalLine) parts.push(globalLine + '.')

  if (err.retryAfter) {
    const minutes = Math.ceil(err.retryAfter / 60)
    parts.push(`Réessaie dans ~${minutes} min.`)
  } else {
    // Strava reset les fenêtres 15 min toutes les heures à :00, :15, :30, :45.
    parts.push('Le compteur 15 min est remis à zéro à chaque quart d\'heure plein ; le compteur jour à minuit UTC.')
  }
  return parts.join(' ')
}

export async function runBackfill(
  initialUser: User,
  hooks: BackfillHooks = {},
): Promise<BackfillResult> {
  const db = useDb()
  let user = initialUser

  await db
    .update(users)
    .set({
      backfillStatus: 'running',
      backfillError: null,
      backfillDone: false,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))

  try {
    let page = 1
    let total = 0
    let failed = 0

    while (true) {
      const { data: list, user: u } = await listAthleteActivities(user, {
        page,
        perPage: PAGE_SIZE,
      })
      user = u

      if (list.length === 0) break
      hooks.onPage?.(page, list.length)

      for (const summary of list) {
        try {
          user = await syncActivity(user, summary.id)
          total++
          hooks.onProgress?.(total)
        } catch (err) {
          // Fatal Strava errors — stop the whole backfill so it can be retried later.
          if (err instanceof StravaRateLimitError || err instanceof StravaUnauthorizedError) {
            throw err
          }
          failed++
          console.error(`[backfill] failed activity ${summary.id}`, err)
        }
        await sleep(RATE_LIMIT_DELAY_MS)
      }

      if (list.length < PAGE_SIZE) break
      page++
    }

    await db
      .update(users)
      .set({
        backfillDone: true,
        backfillStatus: 'idle',
        backfillError: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))

    return { total, failed }
  } catch (err) {
    let message: string
    if (err instanceof StravaRateLimitError) {
      message = describeRateLimit(err)
    } else if (err instanceof StravaUnauthorizedError) {
      message = 'Token Strava invalide ou révoqué. Déconnecte-toi puis reconnecte-toi pour rafraîchir l\'autorisation.'
    } else {
      message = err instanceof Error ? err.message : String(err)
    }

    await db
      .update(users)
      .set({
        backfillStatus: 'error',
        backfillError: message,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))

    console.error('[backfill] aborted —', message)
    throw err
  }
}
