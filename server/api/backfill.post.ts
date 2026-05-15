import { requireCurrentUser } from '../utils/auth'
import { runBackfill } from '../utils/backfill'

export default defineEventHandler(async (event) => {
  const user = await requireCurrentUser(event)

  // Fire-and-forget — Strava backfill takes ~8 minutes for 465 activities
  runBackfill(user).catch((err) => {
    console.error('[backfill] job failed', err)
  })

  return { started: true }
})
