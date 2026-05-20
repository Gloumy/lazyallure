import { eq } from 'drizzle-orm'
import { useDb } from '../db'
import {
  users,
  activities,
  bestEfforts,
  segments,
  segmentEfforts,
  splits,
  type User,
} from '../db/schema'
import { calculateScore } from './score'
import type {
  StravaActivitySummary,
  StravaDetailedActivity,
  StravaTokenResponse,
} from '../../shared/types/strava'

const STRAVA_API = 'https://www.strava.com/api/v3'
const STRAVA_OAUTH_TOKEN_URL = 'https://www.strava.com/oauth/token'

// Refresh tokens 5 minutes before they expire to avoid races
const REFRESH_THRESHOLD_MS = 5 * 60 * 1000

export class StravaRateLimitError extends Error {
  status = 429 as const
  retryAfter?: number
  // Overall API rate limit (X-RateLimit-*)
  limit?: string | null
  usage?: string | null
  // Read-specific rate limit (X-ReadRateLimit-*) — usually the one that gets saturated first
  readLimit?: string | null
  readUsage?: string | null
  constructor(
    message: string,
    opts: {
      retryAfter?: number
      limit?: string | null
      usage?: string | null
      readLimit?: string | null
      readUsage?: string | null
    } = {},
  ) {
    super(message)
    this.name = 'StravaRateLimitError'
    this.retryAfter = opts.retryAfter
    this.limit = opts.limit
    this.usage = opts.usage
    this.readLimit = opts.readLimit
    this.readUsage = opts.readUsage
  }
}

export class StravaUnauthorizedError extends Error {
  status = 401 as const
  constructor(message: string) {
    super(message)
    this.name = 'StravaUnauthorizedError'
  }
}

export class StravaHttpError extends Error {
  constructor(public status: number, public statusText: string, message: string) {
    super(message)
    this.name = 'StravaHttpError'
  }
}

function getStravaOAuthCreds() {
  const clientId = process.env.NUXT_OAUTH_STRAVA_CLIENT_ID
  const clientSecret = process.env.NUXT_OAUTH_STRAVA_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error('NUXT_OAUTH_STRAVA_CLIENT_ID / _SECRET are not set')
  }
  return { clientId, clientSecret }
}

async function jsonFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    if (res.status === 429) {
      const retryAfterHeader = res.headers.get('Retry-After')
      const retryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined
      throw new StravaRateLimitError(
        `Strava rate limit hit on ${url}`,
        {
          retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
          limit: res.headers.get('X-RateLimit-Limit'),
          usage: res.headers.get('X-RateLimit-Usage'),
          readLimit: res.headers.get('X-ReadRateLimit-Limit'),
          readUsage: res.headers.get('X-ReadRateLimit-Usage'),
        },
      )
    }
    if (res.status === 401) {
      throw new StravaUnauthorizedError(`Strava 401 on ${url} — token invalid or revoked`)
    }
    const text = await res.text().catch(() => '')
    throw new StravaHttpError(
      res.status,
      res.statusText,
      `HTTP ${res.status} ${res.statusText} on ${url}: ${text.slice(0, 200)}`,
    )
  }
  return res.json() as Promise<T>
}

async function refreshAccessToken(user: User): Promise<User> {
  const { clientId, clientSecret } = getStravaOAuthCreds()
  const tokens = await jsonFetch<StravaTokenResponse>(STRAVA_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: user.refreshToken,
    }),
  })

  const db = useDb()
  const [updated] = await db
    .update(users)
    .set({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: new Date(tokens.expires_at * 1000),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning()

  return updated
}

async function getValidAccessToken(user: User): Promise<{ user: User; accessToken: string }> {
  if (user.tokenExpiresAt.getTime() - Date.now() < REFRESH_THRESHOLD_MS) {
    const refreshed = await refreshAccessToken(user)
    return { user: refreshed, accessToken: refreshed.accessToken }
  }
  return { user, accessToken: user.accessToken }
}

export async function stravaFetch<T>(
  user: User,
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; user: User }> {
  const { user: u, accessToken } = await getValidAccessToken(user)
  const data = await jsonFetch<T>(`${STRAVA_API}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${accessToken}`,
    },
  })
  return { data, user: u }
}

export async function listAthleteActivities(
  user: User,
  params: { page: number; perPage?: number; before?: number; after?: number },
): Promise<{ data: StravaActivitySummary[]; user: User }> {
  const query = new URLSearchParams()
  query.set('page', String(params.page))
  query.set('per_page', String(params.perPage ?? 100))
  if (params.before) query.set('before', String(params.before))
  if (params.after) query.set('after', String(params.after))
  return stravaFetch<StravaActivitySummary[]>(user, `/athlete/activities?${query.toString()}`)
}

export async function getActivity(
  user: User,
  activityId: number,
): Promise<{ data: StravaDetailedActivity; user: User }> {
  return stravaFetch<StravaDetailedActivity>(user, `/activities/${activityId}`)
}

export interface StravaStreamSet {
  time?: { data: number[] }
  distance?: { data: number[] }
  altitude?: { data: number[] }
  heartrate?: { data: number[] }
  velocity_smooth?: { data: number[] }
  cadence?: { data: number[] }
  watts?: { data: number[] }
  grade_smooth?: { data: number[] }
}

const STREAM_KEYS = 'time,distance,altitude,heartrate,velocity_smooth,cadence,watts,grade_smooth'

export async function getActivityStreams(
  user: User,
  activityId: number,
): Promise<{ data: StravaStreamSet; user: User }> {
  return stravaFetch<StravaStreamSet>(
    user,
    `/activities/${activityId}/streams?keys=${STREAM_KEYS}&key_by_type=true`,
  )
}

export async function syncActivity(user: User, activityId: number): Promise<User> {
  const { data: activity, user: u } = await getActivity(user, activityId)
  await upsertActivity(u, activity)
  return u
}

export async function deleteActivity(activityId: number): Promise<void> {
  const db = useDb()
  await db.delete(activities).where(eq(activities.id, activityId))
}

// --- Webhook push subscription management ---
// Strava allows exactly one push subscription per application. These calls
// authenticate with the raw client_id/client_secret (not a user access token).

const STRAVA_PUSH_SUBSCRIPTIONS = `${STRAVA_API}/push_subscriptions`

export interface StravaWebhookSubscription {
  id: number
  callback_url: string
  created_at: string
  updated_at: string
}

export async function getWebhookSubscription(): Promise<StravaWebhookSubscription | null> {
  const { clientId, clientSecret } = getStravaOAuthCreds()
  const params = new URLSearchParams({ client_id: clientId, client_secret: clientSecret })
  const subs = await jsonFetch<StravaWebhookSubscription[]>(
    `${STRAVA_PUSH_SUBSCRIPTIONS}?${params}`,
  )
  return subs[0] ?? null
}

export async function createWebhookSubscription(
  callbackUrl: string,
  verifyToken: string,
): Promise<{ id: number }> {
  const { clientId, clientSecret } = getStravaOAuthCreds()
  // Strava synchronously GETs callbackUrl to validate it; the POST response
  // only carries the new subscription id (no callback_url / timestamps).
  return jsonFetch<{ id: number }>(STRAVA_PUSH_SUBSCRIPTIONS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      callback_url: callbackUrl,
      verify_token: verifyToken,
    }),
  })
}

export async function deleteWebhookSubscription(id: number): Promise<void> {
  const { clientId, clientSecret } = getStravaOAuthCreds()
  const params = new URLSearchParams({ client_id: clientId, client_secret: clientSecret })
  const res = await fetch(`${STRAVA_PUSH_SUBSCRIPTIONS}/${id}?${params}`, {
    method: 'DELETE',
  })
  // A successful delete returns 204 No Content.
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new StravaHttpError(
      res.status,
      res.statusText,
      `Failed to delete subscription ${id}: ${text.slice(0, 200)}`,
    )
  }
}

export async function upsertActivity(
  user: User,
  activity: StravaDetailedActivity,
): Promise<void> {
  const db = useDb()

  const score = calculateScore({
    sufferScore: activity.suffer_score ?? null,
    sportType: activity.sport_type,
    movingTime: activity.moving_time,
  })

  const startLatlng =
    activity.start_latlng && activity.start_latlng.length === 2
      ? activity.start_latlng
      : null

  const activityValues = {
    name: activity.name,
    sportType: activity.sport_type,
    startDate: activity.start_date ? new Date(activity.start_date) : null,
    distance: activity.distance,
    movingTime: activity.moving_time,
    elapsedTime: activity.elapsed_time,
    totalElevationGain: activity.total_elevation_gain,
    averageSpeed: activity.average_speed ?? null,
    maxSpeed: activity.max_speed ?? null,
    averageHeartrate: activity.average_heartrate ?? null,
    maxHeartrate: activity.max_heartrate ?? null,
    averageCadence: activity.average_cadence ?? null,
    sufferScore: activity.suffer_score ?? null,
    score,
    mapPolyline: activity.map?.summary_polyline ?? null,
    startLatlng,
    private: activity.private ?? false,
    trainer: activity.trainer ?? false,
    commute: activity.commute ?? false,
  }

  const bestEffortRows = activity.best_efforts?.map((be) => ({
    id: be.id,
    activityId: activity.id,
    name: be.name,
    distance: be.distance,
    elapsedTime: be.elapsed_time,
    movingTime: be.moving_time,
    startDate: be.start_date ? new Date(be.start_date) : null,
    prRank: be.pr_rank,
  })) ?? []

  const uniqueSegments = activity.segment_efforts?.length
    ? Array.from(
        new Map(
          activity.segment_efforts.map((se) => [
            se.segment.id,
            {
              id: se.segment.id,
              name: se.segment.name,
              activityType: se.segment.activity_type,
              distance: se.segment.distance,
              averageGrade: se.segment.average_grade,
              maximumGrade: se.segment.maximum_grade,
              elevationHigh: se.segment.elevation_high,
              elevationLow: se.segment.elevation_low,
              totalElevationGain: se.segment.total_elevation_gain ?? null,
              startLatlng: se.segment.start_latlng,
              endLatlng: se.segment.end_latlng,
            },
          ]),
        ).values(),
      )
    : []

  const segmentEffortRows = activity.segment_efforts?.map((se) => ({
    activityId: activity.id,
    segmentId: se.segment.id,
    name: se.name,
    elapsedTime: se.elapsed_time,
    movingTime: se.moving_time,
    startDate: se.start_date ? new Date(se.start_date) : null,
    distance: se.distance,
    averageHeartrate: se.average_heartrate ?? null,
    maxHeartrate: se.max_heartrate ?? null,
    averageWatts: se.average_watts ?? null,
    prRank: se.pr_rank ?? null,
    komRank: se.kom_rank ?? null,
  })) ?? []

  const splitRows = activity.splits_metric?.map((sp) => ({
    activityId: activity.id,
    split: sp.split,
    distance: sp.distance,
    elapsedTime: sp.elapsed_time,
    movingTime: sp.moving_time,
    elevationDifference: sp.elevation_difference ?? null,
    averageSpeed: sp.average_speed,
    averageHeartrate: sp.average_heartrate ?? null,
    averageGradeAdjustedSpeed: sp.average_grade_adjusted_speed ?? null,
    paceZone: sp.pace_zone ?? null,
  })) ?? []

  await db.transaction(async (tx) => {
    await tx
      .insert(activities)
      .values({ id: activity.id, userId: user.id, ...activityValues })
      .onConflictDoUpdate({ target: activities.id, set: activityValues })

    await tx.delete(bestEfforts).where(eq(bestEfforts.activityId, activity.id))
    if (bestEffortRows.length) {
      await tx.insert(bestEfforts).values(bestEffortRows)
    }

    for (const seg of uniqueSegments) {
      await tx.insert(segments).values(seg).onConflictDoUpdate({
        target: segments.id,
        set: {
          name: seg.name,
          activityType: seg.activityType,
          distance: seg.distance,
          averageGrade: seg.averageGrade,
          maximumGrade: seg.maximumGrade,
          elevationHigh: seg.elevationHigh,
          elevationLow: seg.elevationLow,
          totalElevationGain: seg.totalElevationGain,
          startLatlng: seg.startLatlng,
          endLatlng: seg.endLatlng,
        },
      })
    }

    await tx
      .delete(segmentEfforts)
      .where(eq(segmentEfforts.activityId, activity.id))
    if (segmentEffortRows.length) {
      await tx.insert(segmentEfforts).values(segmentEffortRows)
    }

    await tx.delete(splits).where(eq(splits.activityId, activity.id))
    if (splitRows.length) {
      await tx.insert(splits).values(splitRows)
    }
  })
}
