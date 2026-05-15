import { eq } from 'drizzle-orm'
import { useDb } from '../db'
import { users } from '../db/schema'
import { deleteActivity, syncActivity } from '../utils/strava'
import type { StravaWebhookEvent } from '../../shared/types/strava'

async function processEvent(payload: StravaWebhookEvent): Promise<void> {
  if (payload.object_type !== 'activity') return

  const db = useDb()
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.stravaAthleteId, payload.owner_id))
    .limit(1)

  if (!user) {
    console.warn(`[webhook] unknown owner_id ${payload.owner_id}`)
    return
  }

  if (payload.aspect_type === 'delete') {
    await deleteActivity(payload.object_id)
    return
  }

  // create or update → fetch full activity and upsert
  await syncActivity(user, payload.object_id)
}

export default defineEventHandler(async (event) => {
  const body = await readBody<StravaWebhookEvent>(event)

  // Strava expects a 200 within 2 seconds — process async, never await
  processEvent(body).catch((err) => {
    console.error('[webhook] processing error', err)
  })

  return { received: true }
})
