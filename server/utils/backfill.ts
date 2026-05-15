import { eq } from 'drizzle-orm'
import { useDb } from '../db'
import { users, type User } from '../db/schema'
import { listAthleteActivities, syncActivity } from './strava'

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

export async function runBackfill(
  initialUser: User,
  hooks: BackfillHooks = {},
): Promise<BackfillResult> {
  const db = useDb()
  let user = initialUser

  await db
    .update(users)
    .set({ backfillStatus: 'running', updatedAt: new Date() })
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
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))

    return { total, failed }
  } catch (err) {
    await db
      .update(users)
      .set({ backfillStatus: 'error', updatedAt: new Date() })
      .where(eq(users.id, user.id))
    throw err
  }
}
