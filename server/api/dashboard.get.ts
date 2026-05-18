import { and, asc, eq, gte, inArray, isNotNull, sql, sum } from 'drizzle-orm'
import { useDb } from '../db'
import { activities, bestEfforts } from '../db/schema'
import { requireCurrentUser } from '../utils/auth'
import { calculateTrainingLoad } from '../utils/training-load'
import { slugifyDistance } from '../../shared/utils/slug'
import type {
  CalendarHeatmapDay,
  CategoryPeriodStats,
  DashboardResponse,
  SportCategoryStats,
  WeeklyActivityPoint,
} from '../../shared/types/dashboard'

const SPORT_CATEGORIES: Array<{ key: string; label: string; sportTypes: string[] }> = [
  { key: 'Run', label: 'Course', sportTypes: ['Run', 'TrailRun', 'VirtualRun'] },
  { key: 'Ride', label: 'Vélo', sportTypes: ['Ride', 'MountainBikeRide', 'GravelRide', 'VirtualRide', 'EBikeRide'] },
  { key: 'Swim', label: 'Natation', sportTypes: ['Swim'] },
  { key: 'Hike', label: 'Marche', sportTypes: ['Hike', 'Walk'] },
]

function categoryOf(sportType: string | null): string | null {
  if (!sportType) return null
  for (const cat of SPORT_CATEGORIES) {
    if (cat.sportTypes.includes(sportType)) return cat.key
  }
  return null
}

function emptyPeriod(): CategoryPeriodStats {
  return { activities: 0, distance: 0, duration: 0, elevation: 0 }
}

// Dashboard PR widget surfaces a curated set of race distances; everything
// else (1 mile, 2 mile, 15K, etc.) is still available on /records.
const DASHBOARD_PR_NAMES = ['1K', '5K', '10K', '10 mile', '20K', 'Half-Marathon']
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

  // Per-sport stats (Strava-style 4-week avg + YTD + all-time, by category)
  const now = new Date()
  const fourWeeksAgo = new Date(now.getTime() - 28 * 86400 * 1000)
  const currentYear = now.getUTCFullYear()
  const yearStart = new Date(Date.UTC(currentYear, 0, 1))

  const perCategory = new Map<
    string,
    { last4: CategoryPeriodStats; year: CategoryPeriodStats; allTime: CategoryPeriodStats }
  >()

  for (const a of allActivities) {
    const cat = categoryOf(a.sportType)
    if (!cat) continue

    let bucket = perCategory.get(cat)
    if (!bucket) {
      bucket = { last4: emptyPeriod(), year: emptyPeriod(), allTime: emptyPeriod() }
      perCategory.set(cat, bucket)
    }

    const dist = a.distance ?? 0
    const dur = a.movingTime ?? 0
    const elev = a.totalElevationGain ?? 0

    bucket.allTime.activities++
    bucket.allTime.distance += dist
    bucket.allTime.duration += dur
    bucket.allTime.elevation += elev

    if (a.startDate && a.startDate >= yearStart) {
      bucket.year.activities++
      bucket.year.distance += dist
      bucket.year.duration += dur
      bucket.year.elevation += elev
    }
    if (a.startDate && a.startDate >= fourWeeksAgo) {
      bucket.last4.activities++
      bucket.last4.distance += dist
      bucket.last4.duration += dur
      bucket.last4.elevation += elev
    }
  }

  const sportStats: SportCategoryStats[] = SPORT_CATEGORIES
    .filter((cat) => perCategory.has(cat.key))
    .map((cat) => {
      const b = perCategory.get(cat.key)!
      return {
        key: cat.key,
        label: cat.label,
        weekly: {
          activitiesPerWeek: b.last4.activities / 4,
          distancePerWeek: b.last4.distance / 4,
          durationPerWeek: b.last4.duration / 4,
          elevationPerWeek: b.last4.elevation / 4,
        },
        currentYear: { year: currentYear, ...b.year },
        allTime: b.allTime,
      }
    })
    .sort((a, b) => b.allTime.activities - a.allTime.activities)

  // Curated race distances. Strava's pr_rank=1 is set on the activity that
  // held the PR *at the time*, and our DB keeps every historical PR ranked 1,
  // so we can't trust pr_rank to identify the current record. Instead pull
  // every effort for the whitelisted names, sort by elapsed time, and keep
  // the first hit per name — that's the actual current best.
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
        inArray(bestEfforts.name, DASHBOARD_PR_NAMES),
        isNotNull(bestEfforts.elapsedTime),
      ),
    )
    .orderBy(asc(bestEfforts.elapsedTime))

  const bestByName = new Map<string, typeof prRows[number]>()
  for (const r of prRows) {
    if (r.name && !bestByName.has(r.name)) bestByName.set(r.name, r)
  }

  // Output in whitelist order (already shortest → longest distance).
  const recentPrs = DASHBOARD_PR_NAMES
    .map((name) => bestByName.get(name))
    .filter((r): r is NonNullable<typeof r> => r !== undefined)
    .map((r) => ({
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
    sportStats,
    lastActivity,
    recentPrs,
  }
})
