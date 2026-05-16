import { asc, eq } from 'drizzle-orm'
import { useDb } from '../db'
import { activities } from '../db/schema'
import { requireCurrentUser } from '../utils/auth'
import {
  calculateTrainingLoad,
  computeSportDistribution,
  computeWeeklyDistance,
} from '../utils/training-load'
import type { LoadResponse } from '../../shared/types/load'

const TRAINING_LOAD_DAYS = 180
const WEEKS = 16
const SPORT_DISTRIBUTION_DAYS = 90

export default defineEventHandler(async (event): Promise<LoadResponse> => {
  const user = await requireCurrentUser(event)
  const db = useDb()

  const rows = await db
    .select({
      startDate: activities.startDate,
      score: activities.score,
      distance: activities.distance,
      movingTime: activities.movingTime,
      sportType: activities.sportType,
    })
    .from(activities)
    .where(eq(activities.userId, user.id))
    .orderBy(asc(activities.startDate))

  const allLoad = calculateTrainingLoad(rows)
  const trainingLoad = allLoad.slice(-TRAINING_LOAD_DAYS)
  const current = allLoad.length
    ? {
        ctl: allLoad[allLoad.length - 1]!.ctl,
        atl: allLoad[allLoad.length - 1]!.atl,
        tsb: allLoad[allLoad.length - 1]!.tsb,
      }
    : { ctl: 0, atl: 0, tsb: 0 }

  const weeklyDistance = computeWeeklyDistance(rows, WEEKS)

  const sportCutoff = new Date(Date.now() - SPORT_DISTRIBUTION_DAYS * 24 * 60 * 60 * 1000)
  const recentActivities = rows.filter(
    (a) => a.startDate && a.startDate >= sportCutoff,
  )
  const sportDistribution = computeSportDistribution(recentActivities)

  return { trainingLoad, weeklyDistance, sportDistribution, current }
})
