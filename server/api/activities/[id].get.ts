import { and, asc, eq } from 'drizzle-orm'
import { useDb } from '../../db'
import {
  activities,
  bestEfforts,
  segmentEfforts,
  splits,
} from '../../db/schema'
import { requireCurrentUser } from '../../utils/auth'
import type { ActivityDetailResponse } from '../../../shared/types/activities'

export default defineEventHandler(async (event): Promise<ActivityDetailResponse> => {
  const user = await requireCurrentUser(event)
  const idParam = getRouterParam(event, 'id')
  const id = idParam ? Number(idParam) : NaN
  if (!Number.isFinite(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity id' })
  }

  const db = useDb()

  const activity = await db.query.activities.findFirst({
    where: and(eq(activities.id, id), eq(activities.userId, user.id)),
    with: {
      bestEfforts: { orderBy: [asc(bestEfforts.distance)] },
      segmentEfforts: { orderBy: [asc(segmentEfforts.startDate)] },
      splits: { orderBy: [asc(splits.split)] },
    },
  })

  if (!activity) {
    throw createError({ statusCode: 404, statusMessage: 'Activity not found' })
  }

  return {
    id: activity.id,
    name: activity.name,
    sportType: activity.sportType,
    startDate: activity.startDate ? activity.startDate.toISOString() : null,
    distance: activity.distance,
    movingTime: activity.movingTime,
    elapsedTime: activity.elapsedTime,
    totalElevationGain: activity.totalElevationGain,
    averageSpeed: activity.averageSpeed,
    maxSpeed: activity.maxSpeed,
    averageHeartrate: activity.averageHeartrate,
    maxHeartrate: activity.maxHeartrate,
    averageCadence: activity.averageCadence,
    sufferScore: activity.sufferScore,
    score: activity.score,
    mapPolyline: activity.mapPolyline,
    startLatlng: activity.startLatlng,
    private: activity.private,
    trainer: activity.trainer,
    commute: activity.commute,
    bestEfforts: activity.bestEfforts.map((be) => ({
      id: be.id,
      name: be.name,
      distance: be.distance,
      elapsedTime: be.elapsedTime,
      movingTime: be.movingTime,
      startDate: be.startDate ? be.startDate.toISOString() : null,
      prRank: be.prRank,
    })),
    segmentEfforts: activity.segmentEfforts.map((se) => ({
      id: se.id,
      segmentId: se.segmentId,
      name: se.name,
      elapsedTime: se.elapsedTime,
      movingTime: se.movingTime,
      distance: se.distance,
      averageHeartrate: se.averageHeartrate,
      maxHeartrate: se.maxHeartrate,
      averageWatts: se.averageWatts,
      prRank: se.prRank,
      komRank: se.komRank,
      startDate: se.startDate ? se.startDate.toISOString() : null,
    })),
    splits: activity.splits.map((sp) => ({
      split: sp.split,
      distance: sp.distance,
      elapsedTime: sp.elapsedTime,
      movingTime: sp.movingTime,
      elevationDifference: sp.elevationDifference,
      averageSpeed: sp.averageSpeed,
      averageHeartrate: sp.averageHeartrate,
      averageGradeAdjustedSpeed: sp.averageGradeAdjustedSpeed,
      paceZone: sp.paceZone,
    })),
  }
})
