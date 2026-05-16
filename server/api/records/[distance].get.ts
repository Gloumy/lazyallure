import { and, asc, eq, isNotNull } from 'drizzle-orm'
import { useDb } from '../../db'
import { activities, bestEfforts } from '../../db/schema'
import { requireCurrentUser } from '../../utils/auth'
import { slugifyDistance } from '../../../shared/utils/slug'
import type {
  RecordHistoryResponse,
  RecordHistoryAttempt,
} from '../../../shared/types/records'

export default defineEventHandler(async (event): Promise<RecordHistoryResponse> => {
  const user = await requireCurrentUser(event)
  const slug = getRouterParam(event, 'distance')
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Missing distance' })
  }

  const db = useDb()

  // Find the real distance name by slugifying all distinct names from this user
  const distinctNames = await db
    .selectDistinct({ name: bestEfforts.name })
    .from(bestEfforts)
    .innerJoin(activities, eq(bestEfforts.activityId, activities.id))
    .where(and(eq(activities.userId, user.id), isNotNull(bestEfforts.name)))

  const realName = distinctNames
    .map((r) => r.name)
    .find((n): n is string => n !== null && slugifyDistance(n) === slug)

  if (!realName) {
    throw createError({ statusCode: 404, statusMessage: 'Distance not found' })
  }

  const rows = await db
    .select({
      effortId: bestEfforts.id,
      activityId: activities.id,
      activityName: activities.name,
      sportType: activities.sportType,
      startDate: bestEfforts.startDate,
      elapsedTime: bestEfforts.elapsedTime,
      movingTime: bestEfforts.movingTime,
      distance: bestEfforts.distance,
      prRank: bestEfforts.prRank,
    })
    .from(bestEfforts)
    .innerJoin(activities, eq(bestEfforts.activityId, activities.id))
    .where(and(eq(activities.userId, user.id), eq(bestEfforts.name, realName)))
    .orderBy(asc(bestEfforts.startDate))

  const attempts: RecordHistoryAttempt[] = rows.map((r) => ({
    effortId: r.effortId,
    activityId: r.activityId,
    activityName: r.activityName,
    sportType: r.sportType,
    date: r.startDate ? r.startDate.toISOString() : null,
    elapsedTime: r.elapsedTime,
    movingTime: r.movingTime,
    distance: r.distance,
    prRank: r.prRank,
  }))

  const bestTime = attempts.reduce<number | null>((min, a) => {
    if (a.elapsedTime == null) return min
    return min == null || a.elapsedTime < min ? a.elapsedTime : min
  }, null)

  const distance = rows[0]?.distance ?? null

  return {
    name: realName,
    slug,
    distance,
    bestTime,
    attempts,
  }
})
