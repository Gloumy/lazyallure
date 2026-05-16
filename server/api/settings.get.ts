import { count, desc, eq } from 'drizzle-orm'
import { useDb } from '../db'
import { activities } from '../db/schema'
import { requireCurrentUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await requireCurrentUser(event)
  const db = useDb()

  const [{ value: totalActivities }] = await db
    .select({ value: count() })
    .from(activities)
    .where(eq(activities.userId, user.id))

  const [lastActivity] = await db
    .select({ startDate: activities.startDate })
    .from(activities)
    .where(eq(activities.userId, user.id))
    .orderBy(desc(activities.startDate))
    .limit(1)

  return {
    user: {
      id: user.id,
      stravaAthleteId: user.stravaAthleteId,
      firstname: user.firstname,
      lastname: user.lastname,
      username: user.username,
      profilePicture: user.profilePicture,
      createdAt: user.createdAt.toISOString(),
    },
    stats: {
      totalActivities,
      lastActivityDate: lastActivity?.startDate
        ? lastActivity.startDate.toISOString()
        : null,
    },
    backfill: {
      done: user.backfillDone,
      status: user.backfillStatus as 'idle' | 'running' | 'error',
      error: user.backfillError,
    },
  }
})
