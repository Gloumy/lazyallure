import { and, eq, sql } from 'drizzle-orm'
import { useDb } from '../../../db'
import { activities, segmentEfforts } from '../../../db/schema'
import { requireCurrentUser } from '../../../utils/auth'
import type {
  SimilarActivitiesResponse,
  SimilarActivity,
} from '../../../../shared/types/activities'

const LIMIT = 8
const MIN_SHARED_SEGMENTS = 2
// Fallback heuristic — same starting point within ~200m and distance within ±15%.
const START_LATLNG_DELTA = 0.002 // ≈ 220m at the equator
const DISTANCE_TOLERANCE = 0.15

interface Row extends Record<string, unknown> {
  id: number
  name: string | null
  startDate: Date | string | null
  sportType: string | null
  distance: number | null
  movingTime: number | null
  totalElevationGain: number | null
  averageSpeed: number | null
  averageHeartrate: number | null
  score: number | null
  hasPr: boolean
  similarity: number
  sharedSegments: number | null
}

function toIso(v: Date | string | null): string | null {
  if (v == null) return null
  if (v instanceof Date) return v.toISOString()
  // postgres-js with execute() returns timestamps as strings — normalize.
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function serialize(row: Row, matchType: 'segments' | 'route'): SimilarActivity {
  return {
    id: Number(row.id),
    name: row.name,
    startDate: toIso(row.startDate),
    sportType: row.sportType,
    distance: row.distance != null ? Number(row.distance) : null,
    movingTime: row.movingTime != null ? Number(row.movingTime) : null,
    totalElevationGain: row.totalElevationGain != null ? Number(row.totalElevationGain) : null,
    averageSpeed: row.averageSpeed != null ? Number(row.averageSpeed) : null,
    averageHeartrate: row.averageHeartrate != null ? Number(row.averageHeartrate) : null,
    score: row.score != null ? Number(row.score) : null,
    hasPr: Boolean(row.hasPr),
    similarity: Number(row.similarity) || 0,
    matchType,
    sharedSegments: row.sharedSegments != null ? Number(row.sharedSegments) : null,
  }
}

export default defineEventHandler(async (event): Promise<SimilarActivitiesResponse> => {
  const user = await requireCurrentUser(event)
  const idParam = getRouterParam(event, 'id')
  const id = idParam ? Number(idParam) : NaN
  if (!Number.isFinite(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity id' })
  }

  const db = useDb()

  const [current] = await db
    .select({
      id: activities.id,
      sportType: activities.sportType,
      distance: activities.distance,
      startLatlng: activities.startLatlng,
    })
    .from(activities)
    .where(and(eq(activities.id, id), eq(activities.userId, user.id)))
    .limit(1)

  if (!current) {
    throw createError({ statusCode: 404, statusMessage: 'Activity not found' })
  }

  // Strategy 1 — Jaccard on shared segments. Most accurate signal that two
  // outings actually overlap on the same course.
  const segmentRows = await db.execute<Row>(sql`
    WITH current_segs AS (
      SELECT DISTINCT segment_id FROM ${segmentEfforts} WHERE activity_id = ${id}
    ),
    cur_count AS (SELECT COUNT(*)::int AS n FROM current_segs),
    candidates AS (
      SELECT
        se.activity_id,
        COUNT(DISTINCT se.segment_id)::int AS shared
      FROM ${segmentEfforts} se
      WHERE se.segment_id IN (SELECT segment_id FROM current_segs)
        AND se.activity_id <> ${id}
      GROUP BY se.activity_id
      HAVING COUNT(DISTINCT se.segment_id) >= ${MIN_SHARED_SEGMENTS}
    ),
    candidate_totals AS (
      SELECT activity_id, COUNT(DISTINCT segment_id)::int AS total
      FROM ${segmentEfforts}
      WHERE activity_id IN (SELECT activity_id FROM candidates)
      GROUP BY activity_id
    )
    SELECT
      a.id AS "id",
      a.name AS "name",
      a.start_date AS "startDate",
      a.sport_type AS "sportType",
      a.distance AS "distance",
      a.moving_time AS "movingTime",
      a.total_elevation_gain AS "totalElevationGain",
      a.average_speed AS "averageSpeed",
      a.average_heartrate AS "averageHeartrate",
      a.score AS "score",
      EXISTS (
        SELECT 1 FROM best_efforts be WHERE be.activity_id = a.id AND be.pr_rank IS NOT NULL
      ) AS "hasPr",
      c.shared::float / NULLIF(((SELECT n FROM cur_count) + ct.total - c.shared), 0) AS "similarity",
      c.shared AS "sharedSegments"
    FROM candidates c
    JOIN candidate_totals ct ON ct.activity_id = c.activity_id
    JOIN ${activities} a ON a.id = c.activity_id
    WHERE a.user_id = ${user.id}
      AND a.sport_type = ${current.sportType}
    ORDER BY "similarity" DESC, a.start_date DESC
    LIMIT ${LIMIT}
  `)

  const segmentList = (segmentRows as unknown as Row[]).map((r) => serialize(r, 'segments'))

  if (segmentList.length > 0) {
    return { items: segmentList, matchType: 'segments' }
  }

  // Strategy 2 — same starting point + similar distance. Catches loops from
  // home that don't pass enough segments to score on Jaccard.
  const lat = current.startLatlng?.[0]
  const lng = current.startLatlng?.[1]
  if (
    lat == null
    || lng == null
    || current.distance == null
    || current.distance <= 0
    || !current.sportType
  ) {
    return { items: [], matchType: 'none' }
  }

  const minDistance = current.distance * (1 - DISTANCE_TOLERANCE)
  const maxDistance = current.distance * (1 + DISTANCE_TOLERANCE)

  const routeRows = await db.execute<Row>(sql`
    SELECT
      a.id AS "id",
      a.name AS "name",
      a.start_date AS "startDate",
      a.sport_type AS "sportType",
      a.distance AS "distance",
      a.moving_time AS "movingTime",
      a.total_elevation_gain AS "totalElevationGain",
      a.average_speed AS "averageSpeed",
      a.average_heartrate AS "averageHeartrate",
      a.score AS "score",
      EXISTS (
        SELECT 1 FROM best_efforts be WHERE be.activity_id = a.id AND be.pr_rank IS NOT NULL
      ) AS "hasPr",
      -- Heuristic 0..1: 1 when distance & start are identical, decays with both.
      (
        (1 - LEAST(1, ABS(a.distance - ${current.distance}) / (${current.distance} * ${DISTANCE_TOLERANCE}))) * 0.5
        + (1 - LEAST(1, GREATEST(
            ABS(a.start_latlng[1] - ${lat}),
            ABS(a.start_latlng[2] - ${lng})
          ) / ${START_LATLNG_DELTA})) * 0.5
      )::float AS "similarity",
      NULL::int AS "sharedSegments"
    FROM ${activities} a
    WHERE a.user_id = ${user.id}
      AND a.sport_type = ${current.sportType}
      AND a.id <> ${id}
      AND a.start_latlng IS NOT NULL
      AND a.distance IS NOT NULL
      AND a.distance BETWEEN ${minDistance} AND ${maxDistance}
      AND ABS(a.start_latlng[1] - ${lat}) < ${START_LATLNG_DELTA}
      AND ABS(a.start_latlng[2] - ${lng}) < ${START_LATLNG_DELTA}
    ORDER BY "similarity" DESC, a.start_date DESC
    LIMIT ${LIMIT}
  `)

  const routeList = (routeRows as unknown as Row[]).map((r) => serialize(r, 'route'))

  return {
    items: routeList,
    matchType: routeList.length > 0 ? 'route' : 'none',
  }
})
