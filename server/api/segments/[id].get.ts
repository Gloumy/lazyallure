import { and, asc, desc, eq } from 'drizzle-orm'
import { useDb } from '../../db'
import { activities, segmentEfforts, segments } from '../../db/schema'
import { requireCurrentUser } from '../../utils/auth'
import type {
  SegmentDetailResponse,
  SegmentEffortRow,
} from '../../../shared/types/segments'

export default defineEventHandler(async (event): Promise<SegmentDetailResponse> => {
  const user = await requireCurrentUser(event)
  const idParam = getRouterParam(event, 'id')
  const id = idParam ? Number(idParam) : NaN
  if (!Number.isFinite(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid segment id' })
  }

  const db = useDb()

  const [segment] = await db
    .select()
    .from(segments)
    .where(eq(segments.id, id))
    .limit(1)

  if (!segment) {
    throw createError({ statusCode: 404, statusMessage: 'Segment not found' })
  }

  const effortRows = await db
    .select({
      id: segmentEfforts.id,
      activityId: activities.id,
      activityName: activities.name,
      activityDate: activities.startDate,
      elapsedTime: segmentEfforts.elapsedTime,
      movingTime: segmentEfforts.movingTime,
      averageHeartrate: segmentEfforts.averageHeartrate,
      maxHeartrate: segmentEfforts.maxHeartrate,
      averageWatts: segmentEfforts.averageWatts,
      prRank: segmentEfforts.prRank,
      komRank: segmentEfforts.komRank,
      startDate: segmentEfforts.startDate,
    })
    .from(segmentEfforts)
    .innerJoin(activities, eq(activities.id, segmentEfforts.activityId))
    .where(
      and(
        eq(segmentEfforts.segmentId, id),
        eq(activities.userId, user.id),
      ),
    )
    .orderBy(desc(segmentEfforts.startDate))

  if (effortRows.length === 0) {
    throw createError({ statusCode: 404, statusMessage: 'No efforts for this segment' })
  }

  const efforts: SegmentEffortRow[] = effortRows.map((r) => ({
    id: r.id,
    activityId: r.activityId,
    activityName: r.activityName,
    activityDate: r.activityDate
      ? r.activityDate.toISOString()
      : r.startDate
        ? r.startDate.toISOString()
        : null,
    elapsedTime: r.elapsedTime,
    movingTime: r.movingTime,
    averageHeartrate: r.averageHeartrate,
    maxHeartrate: r.maxHeartrate,
    averageWatts: r.averageWatts,
    prRank: r.prRank,
    komRank: r.komRank,
  }))

  const prTime = efforts.reduce<number | null>((min, e) => {
    if (e.elapsedTime == null) return min
    return min == null || e.elapsedTime < min ? e.elapsedTime : min
  }, null)

  const lastAttemptDate = efforts[0]?.activityDate ?? null

  return {
    id: segment.id,
    name: segment.name,
    activityType: segment.activityType,
    distance: segment.distance,
    averageGrade: segment.averageGrade,
    maximumGrade: segment.maximumGrade,
    elevationHigh: segment.elevationHigh,
    elevationLow: segment.elevationLow,
    totalElevationGain: segment.totalElevationGain,
    startLatlng: segment.startLatlng,
    endLatlng: segment.endLatlng,
    prTime,
    attempts: efforts.length,
    lastAttemptDate,
    efforts,
  }
})
