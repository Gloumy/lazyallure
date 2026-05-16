import { eq, sql } from 'drizzle-orm'
import { useDb } from '../../db'
import { activities, segmentEfforts, segments } from '../../db/schema'
import { requireCurrentUser } from '../../utils/auth'
import type { SegmentsListResponse } from '../../../shared/types/segments'

export default defineEventHandler(async (event): Promise<SegmentsListResponse> => {
  const user = await requireCurrentUser(event)
  const db = useDb()

  const rows = await db
    .select({
      id: segments.id,
      name: segments.name,
      activityType: segments.activityType,
      distance: segments.distance,
      averageGrade: segments.averageGrade,
      maximumGrade: segments.maximumGrade,
      prTime: sql<number | null>`MIN(${segmentEfforts.elapsedTime})`,
      attempts: sql<number>`COUNT(${segmentEfforts.id})::int`,
      lastAttemptDate: sql<Date | null>`MAX(${segmentEfforts.startDate})`,
      hasKom: sql<boolean>`BOOL_OR(${segmentEfforts.komRank} IS NOT NULL)`,
    })
    .from(segments)
    .innerJoin(segmentEfforts, eq(segmentEfforts.segmentId, segments.id))
    .innerJoin(activities, eq(activities.id, segmentEfforts.activityId))
    .where(eq(activities.userId, user.id))
    .groupBy(segments.id)

  const items = rows.map((r) => ({
    ...r,
    lastAttemptDate: r.lastAttemptDate ? new Date(r.lastAttemptDate).toISOString() : null,
  }))

  const activityTypes = Array.from(
    new Set(items.map((r) => r.activityType).filter((t): t is string => !!t)),
  ).sort()

  return { items, activityTypes }
})
