import { and, count, desc, eq, gte, ilike, isNotNull, lte, sql } from 'drizzle-orm'
import { useDb } from '../../db'
import { activities, bestEfforts } from '../../db/schema'
import { requireCurrentUser } from '../../utils/auth'
import type { ActivitiesListResponse } from '../../../shared/types/activities'

function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  if (value == null) return fallback
  const n = Number(value)
  if (!Number.isFinite(n) || n < 1) return fallback
  const v = Math.floor(n)
  return max ? Math.min(v, max) : v
}

function parseString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function parseBool(value: unknown): boolean {
  return value === '1' || value === 'true' || value === true
}

function parsePositiveNumber(value: unknown): number | undefined {
  if (value == null || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

export default defineEventHandler(async (event): Promise<ActivitiesListResponse> => {
  const user = await requireCurrentUser(event)
  const query = getQuery(event)

  const page = parsePositiveInt(query.page, 1)
  const perPage = parsePositiveInt(query.perPage, 25, 100)
  const sportType = parseString(query.sportType)
  const from = parseString(query.from)
  const to = parseString(query.to)
  const prOnly = parseBool(query.prOnly)
  const q = parseString(query.q)
  // Distance inputs are in km (UI-friendly); stored in meters.
  const minDistanceKm = parsePositiveNumber(query.minDistance)
  const maxDistanceKm = parsePositiveNumber(query.maxDistance)

  const conditions = [eq(activities.userId, user.id)]
  if (sportType) conditions.push(eq(activities.sportType, sportType))
  if (from) conditions.push(gte(activities.startDate, new Date(from)))
  if (to) conditions.push(lte(activities.startDate, new Date(to)))
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`
    conditions.push(ilike(activities.name, pattern))
  }
  if (minDistanceKm != null) conditions.push(gte(activities.distance, minDistanceKm * 1000))
  if (maxDistanceKm != null) conditions.push(lte(activities.distance, maxDistanceKm * 1000))
  if (prOnly) {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${bestEfforts}
        WHERE ${bestEfforts.activityId} = ${activities.id}
          AND ${bestEfforts.prRank} IS NOT NULL
      )`,
    )
  }
  const whereClause = and(...conditions)

  const db = useDb()

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(activities)
    .where(whereClause)

  const items = await db
    .select({
      id: activities.id,
      name: activities.name,
      sportType: activities.sportType,
      startDate: activities.startDate,
      distance: activities.distance,
      movingTime: activities.movingTime,
      totalElevationGain: activities.totalElevationGain,
      averageSpeed: activities.averageSpeed,
      averageHeartrate: activities.averageHeartrate,
      score: activities.score,
      hasPr: sql<boolean>`EXISTS (
        SELECT 1 FROM ${bestEfforts}
        WHERE ${bestEfforts.activityId} = ${activities.id}
          AND ${bestEfforts.prRank} IS NOT NULL
      )`,
    })
    .from(activities)
    .where(whereClause)
    .orderBy(desc(activities.startDate))
    .limit(perPage)
    .offset((page - 1) * perPage)

  const sportTypeRows = await db
    .selectDistinct({ sportType: activities.sportType })
    .from(activities)
    .where(and(eq(activities.userId, user.id), isNotNull(activities.sportType)))
    .orderBy(activities.sportType)

  return {
    items: items.map((row) => ({
      ...row,
      startDate: row.startDate ? row.startDate.toISOString() : null,
    })),
    page,
    perPage,
    total,
    sportTypes: sportTypeRows
      .map((r) => r.sportType)
      .filter((s): s is string => s !== null),
  }
})
