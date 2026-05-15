export interface StravaAthlete {
  id: number
  firstname?: string | null
  lastname?: string | null
  username?: string | null
  profile?: string | null
  profile_medium?: string | null
}

export interface StravaActivitySummary {
  id: number
  name: string
  sport_type: string
  start_date: string
  start_date_local?: string
  distance: number
  moving_time: number
  elapsed_time: number
  total_elevation_gain: number
  average_speed?: number | null
  max_speed?: number | null
  average_heartrate?: number | null
  max_heartrate?: number | null
  average_cadence?: number | null
  suffer_score?: number | null
  map?: { summary_polyline?: string | null } | null
  start_latlng?: [number, number] | null
  private?: boolean
  trainer?: boolean
  commute?: boolean
}

export interface StravaBestEffort {
  id: number
  name: string
  distance: number
  elapsed_time: number
  moving_time: number
  start_date: string
  pr_rank: number | null
}

export interface StravaSegment {
  id: number
  name: string
  activity_type: string
  distance: number
  average_grade: number
  maximum_grade: number
  elevation_high: number
  elevation_low: number
  total_elevation_gain?: number | null
  start_latlng: [number, number]
  end_latlng: [number, number]
}

export interface StravaSegmentEffort {
  id: number
  name: string
  elapsed_time: number
  moving_time: number
  start_date: string
  distance: number
  average_heartrate?: number | null
  max_heartrate?: number | null
  average_watts?: number | null
  pr_rank?: number | null
  kom_rank?: number | null
  segment: StravaSegment
}

export interface StravaSplit {
  split: number
  distance: number
  elapsed_time: number
  moving_time: number
  elevation_difference?: number | null
  average_speed: number
  average_heartrate?: number | null
  average_grade_adjusted_speed?: number | null
  pace_zone?: number | null
}

export interface StravaDetailedActivity extends StravaActivitySummary {
  best_efforts?: StravaBestEffort[]
  segment_efforts?: StravaSegmentEffort[]
  splits_metric?: StravaSplit[]
}

export interface StravaTokenResponse {
  access_token: string
  refresh_token: string
  expires_at: number
  expires_in: number
  token_type: 'Bearer'
}

export interface StravaWebhookEvent {
  object_type: 'activity' | 'athlete'
  object_id: number
  owner_id: number
  aspect_type: 'create' | 'update' | 'delete'
  event_time: number
  subscription_id: number
  updates?: Record<string, string>
}
