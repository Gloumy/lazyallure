import { and, eq } from 'drizzle-orm'
import { useDb } from '../../../db'
import { activities, activityStreams } from '../../../db/schema'
import { requireCurrentUser } from '../../../utils/auth'
import {
  getActivityStreams,
  StravaHttpError,
} from '../../../utils/strava'
import type { ActivityStreamsResponse } from '../../../../shared/types/streams'

function serialize(row: typeof activityStreams.$inferSelect): ActivityStreamsResponse {
  return {
    activityId: row.activityId,
    time: row.time,
    distance: row.distance,
    altitude: row.altitude,
    heartrate: row.heartrate,
    velocitySmooth: row.velocitySmooth,
    cadence: row.cadence,
    watts: row.watts,
    gradeSmooth: row.gradeSmooth,
    fetchedAt: row.fetchedAt.toISOString(),
  }
}

export default defineEventHandler(async (event): Promise<ActivityStreamsResponse> => {
  const user = await requireCurrentUser(event)
  const idParam = getRouterParam(event, 'id')
  const id = idParam ? Number(idParam) : NaN
  if (!Number.isFinite(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity id' })
  }

  const db = useDb()

  const [activity] = await db
    .select({ id: activities.id })
    .from(activities)
    .where(and(eq(activities.id, id), eq(activities.userId, user.id)))
    .limit(1)

  if (!activity) {
    throw createError({ statusCode: 404, statusMessage: 'Activity not found' })
  }

  const [cached] = await db
    .select()
    .from(activityStreams)
    .where(eq(activityStreams.activityId, id))
    .limit(1)

  if (cached) return serialize(cached)

  // Fetch from Strava + cache
  try {
    const { data: streams } = await getActivityStreams(user, id)
    const [inserted] = await db
      .insert(activityStreams)
      .values({
        activityId: id,
        time: streams.time?.data ?? null,
        distance: streams.distance?.data ?? null,
        altitude: streams.altitude?.data ?? null,
        heartrate: streams.heartrate?.data ?? null,
        velocitySmooth: streams.velocity_smooth?.data ?? null,
        cadence: streams.cadence?.data ?? null,
        watts: streams.watts?.data ?? null,
        gradeSmooth: streams.grade_smooth?.data ?? null,
      })
      .returning()
    return serialize(inserted!)
  } catch (err) {
    // Manual entries / very old activities have no streams (404). Cache an empty
    // row so we don't keep hitting Strava on every page view.
    if (err instanceof StravaHttpError && err.status === 404) {
      const [inserted] = await db
        .insert(activityStreams)
        .values({ activityId: id })
        .onConflictDoNothing()
        .returning()
      if (inserted) return serialize(inserted)
    }
    throw err
  }
})
