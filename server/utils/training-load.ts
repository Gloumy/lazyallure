// CTL = chronic training load (fitness) — 42-day EMA
// ATL = acute training load (fatigue) — 7-day EMA
// TSB = training stress balance (form) = CTL(d-1) - ATL(d-1)

import type {
  LoadDayPoint,
  SportDistributionEntry,
  WeeklyDistancePoint,
} from '../../shared/types/load'

const CTL_TC = 42
const ATL_TC = 7

function toDateKey(date: Date): string {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  )
    .toISOString()
    .slice(0, 10)
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime())
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function startOfWeek(date: Date): Date {
  const d = startOfUtcDay(date)
  const dow = d.getUTCDay() // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const offset = dow === 0 ? -6 : 1 - dow // shift so weeks start on Monday
  return addDays(d, offset)
}

export function calculateTrainingLoad(
  activities: Array<{ startDate: Date | null; score: number | null }>,
  endDate: Date = new Date(),
): LoadDayPoint[] {
  const scoresByDay = new Map<string, number>()
  let firstDate: Date | null = null

  for (const a of activities) {
    if (!a.startDate || a.score == null) continue
    const key = toDateKey(a.startDate)
    scoresByDay.set(key, (scoresByDay.get(key) ?? 0) + a.score)
    if (!firstDate || a.startDate < firstDate) firstDate = a.startDate
  }

  if (!firstDate) return []

  const result: LoadDayPoint[] = []
  let ctl = 0
  let atl = 0

  let current = startOfUtcDay(firstDate)
  const end = startOfUtcDay(endDate)

  while (current <= end) {
    const key = toDateKey(current)
    const score = scoresByDay.get(key) ?? 0

    // TSB is yesterday's CTL - ATL (before applying today's load)
    const tsb = ctl - atl

    ctl = ctl + (score - ctl) / CTL_TC
    atl = atl + (score - atl) / ATL_TC

    result.push({ date: key, score, ctl, atl, tsb })
    current = addDays(current, 1)
  }

  return result
}

export function computeWeeklyDistance(
  activities: Array<{ startDate: Date | null; distance: number | null }>,
  numWeeks: number,
  now: Date = new Date(),
): WeeklyDistancePoint[] {
  const thisWeek = startOfWeek(now)

  const buckets = new Map<string, number>()
  for (let i = numWeeks - 1; i >= 0; i--) {
    const start = addDays(thisWeek, -i * 7)
    buckets.set(toDateKey(start), 0)
  }

  const oldestStart = addDays(thisWeek, -(numWeeks - 1) * 7)

  for (const a of activities) {
    if (!a.startDate || a.distance == null) continue
    if (a.startDate < oldestStart) continue
    const ws = startOfWeek(a.startDate)
    const key = toDateKey(ws)
    if (buckets.has(key)) {
      buckets.set(key, buckets.get(key)! + a.distance / 1000)
    }
  }

  return Array.from(buckets.entries()).map(([weekStart, km]) => ({
    weekStart,
    km,
  }))
}

export function computeSportDistribution(
  activities: Array<{
    sportType: string | null
    movingTime: number | null
    distance: number | null
  }>,
): SportDistributionEntry[] {
  const byType = new Map<string, SportDistributionEntry>()
  for (const a of activities) {
    if (!a.sportType) continue
    let entry = byType.get(a.sportType)
    if (!entry) {
      entry = {
        sportType: a.sportType,
        count: 0,
        totalDistance: 0,
        totalMovingTime: 0,
      }
      byType.set(a.sportType, entry)
    }
    entry.count++
    if (a.distance) entry.totalDistance += a.distance
    if (a.movingTime) entry.totalMovingTime += a.movingTime
  }
  return Array.from(byType.values()).sort(
    (a, b) => b.totalMovingTime - a.totalMovingTime,
  )
}
