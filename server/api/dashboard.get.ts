import { and, asc, desc, eq, gte, isNotNull, sql, sum } from 'drizzle-orm'
import { useDb } from '../db'
import { activities, bestEfforts } from '../db/schema'
import { requireCurrentUser } from '../utils/auth'
import { calculateTrainingLoad } from '../utils/training-load'
import { slugifyDistance } from '../../shared/utils/slug'
import type {
  CalendarHeatmapDay,
  DashboardResponse,
  WeeklyActivityPoint,
} from '../../shared/types/dashboard'

const RECENT_PRS_LIMIT = 6
const WEEKLY_BAR_WEEKS = 12
const HEATMAP_DAYS = 365

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  )
}

function startOfWeekUtc(date: Date): Date {
  const d = startOfUtcDay(date)
  const dow = d.getUTCDay()
  const offset = dow === 0 ? -6 : 1 - dow
  d.setUTCDate(d.getUTCDate() + offset)
  return d
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export default defineEventHandler(async (event): Promise<DashboardResponse> => {
  const user = await requireCurrentUser(event)
  const db = useDb()

  const allActivities = await db
    .select({
      id: activities.id,
      name: activities.name,
      sportType: activities.sportType,
      startDate: activities.startDate,
      distance: activities.distance,
      movingTime: activities.movingTime,
      totalElevationGain: activities.totalElevationGain,
      averageHeartrate: activities.averageHeartrate,
      averageSpeed: activities.averageSpeed,
      score: activities.score,
    })
    .from(activities)
    .where(eq(activities.userId, user.id))
    .orderBy(asc(activities.startDate))

  const totalActivities = allActivities.length
  const totalDistance = allActivities.reduce((s, a) => s + (a.distance ?? 0), 0)
  const totalElevation = allActivities.reduce(
    (s, a) => s + (a.totalElevationGain ?? 0),
    0,
  )
  const totalMovingTime = allActivities.reduce(
    (s, a) => s + (a.movingTime ?? 0),
    0,
  )

  const weekStart = startOfWeekUtc(new Date())
  const lastWeekStart = new Date(weekStart)
  lastWeekStart.setUTCDate(lastWeekStart.getUTCDate() - 7)

  let weekScore = 0
  let weekActivities = 0
  let lastWeekScore = 0
  let lastWeekActivities = 0
  for (const a of allActivities) {
    if (!a.startDate) continue
    if (a.startDate >= weekStart) {
      weekScore += a.score ?? 0
      weekActivities++
    } else if (a.startDate >= lastWeekStart && a.startDate < weekStart) {
      lastWeekScore += a.score ?? 0
      lastWeekActivities++
    }
  }

  const allLoad = calculateTrainingLoad(allActivities)
  const current = allLoad.length
    ? {
        ctl: allLoad[allLoad.length - 1]!.ctl,
        atl: allLoad[allLoad.length - 1]!.atl,
        tsb: allLoad[allLoad.length - 1]!.tsb,
      }
    : { ctl: 0, atl: 0, tsb: 0 }

  const lastActivitySource = allActivities[allActivities.length - 1] ?? null
  let lastActivity: DashboardResponse['lastActivity'] = null
  if (lastActivitySource) {
    const [hasPrRow] = await db
      .select({ exists: sql<boolean>`true` })
      .from(bestEfforts)
      .where(
        and(
          eq(bestEfforts.activityId, lastActivitySource.id),
          isNotNull(bestEfforts.prRank),
        ),
      )
      .limit(1)

    lastActivity = {
      id: lastActivitySource.id,
      name: lastActivitySource.name,
      sportType: lastActivitySource.sportType,
      startDate: lastActivitySource.startDate?.toISOString() ?? '',
      distance: lastActivitySource.distance,
      movingTime: lastActivitySource.movingTime,
      totalElevationGain: lastActivitySource.totalElevationGain,
      averageHeartrate: lastActivitySource.averageHeartrate,
      averageSpeed: lastActivitySource.averageSpeed,
      score: lastActivitySource.score,
      hasPr: Boolean(hasPrRow),
    }
  }

  // Weekly bar chart — last N weeks, activities count + score sum
  const thisWeek = startOfWeekUtc(new Date())
  const weeklyBuckets = new Map<string, { activities: number; score: number }>()
  for (let i = WEEKLY_BAR_WEEKS - 1; i >= 0; i--) {
    const start = new Date(thisWeek)
    start.setUTCDate(start.getUTCDate() - i * 7)
    weeklyBuckets.set(dateKey(start), { activities: 0, score: 0 })
  }
  const oldestWeekStart = new Date(thisWeek)
  oldestWeekStart.setUTCDate(oldestWeekStart.getUTCDate() - (WEEKLY_BAR_WEEKS - 1) * 7)
  for (const a of allActivities) {
    if (!a.startDate || a.startDate < oldestWeekStart) continue
    const ws = startOfWeekUtc(a.startDate)
    const bucket = weeklyBuckets.get(dateKey(ws))
    if (bucket) {
      bucket.activities++
      bucket.score += a.score ?? 0
    }
  }
  const weeklyActivity: WeeklyActivityPoint[] = Array.from(weeklyBuckets.entries()).map(
    ([weekStart, b]) => ({ weekStart, activities: b.activities, score: b.score }),
  )

  // Calendar heatmap — non-zero days in the last 365 days
  const heatmapStart = new Date(startOfUtcDay(new Date()))
  heatmapStart.setUTCDate(heatmapStart.getUTCDate() - HEATMAP_DAYS + 1)
  const heatmapMap = new Map<string, CalendarHeatmapDay>()
  for (const a of allActivities) {
    if (!a.startDate || a.startDate < heatmapStart) continue
    const key = dateKey(a.startDate)
    const entry = heatmapMap.get(key) ?? { date: key, score: 0, activities: 0 }
    entry.score += a.score ?? 0
    entry.activities++
    heatmapMap.set(key, entry)
  }
  const calendarHeatmap = Array.from(heatmapMap.values())

  const prRows = await db
    .select({
      effortId: bestEfforts.id,
      activityId: activities.id,
      activityName: activities.name,
      name: bestEfforts.name,
      elapsedTime: bestEfforts.elapsedTime,
      date: bestEfforts.startDate,
      sportType: activities.sportType,
    })
    .from(bestEfforts)
    .innerJoin(activities, eq(activities.id, bestEfforts.activityId))
    .where(
      and(
        eq(activities.userId, user.id),
        eq(bestEfforts.prRank, 1),
        isNotNull(bestEfforts.name),
        isNotNull(bestEfforts.elapsedTime),
      ),
    )
    .orderBy(desc(bestEfforts.startDate))
    .limit(RECENT_PRS_LIMIT)

  const recentPrs = prRows.map((r) => ({
    effortId: r.effortId,
    activityId: r.activityId,
    activityName: r.activityName,
    name: r.name!,
    slug: slugifyDistance(r.name!),
    elapsedTime: r.elapsedTime!,
    date: r.date?.toISOString() ?? '',
    sportType: r.sportType,
  }))

  return {
    greeting: { firstname: user.firstname },
    stats: {
      totalActivities,
      totalDistance,
      totalElevation,
      totalMovingTime,
    },
    current,
    week: {
      score: weekScore,
      activities: weekActivities,
      scorePrev: lastWeekScore,
      activitiesPrev: lastWeekActivities,
    },
    weeklyActivity,
    calendarHeatmap,
    lastActivity,
    recentPrs,
  }
})
