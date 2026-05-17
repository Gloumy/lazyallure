export interface ActivityListItem {
  id: number
  name: string | null
  sportType: string | null
  startDate: string | null
  distance: number | null
  movingTime: number | null
  totalElevationGain: number | null
  averageSpeed: number | null
  averageHeartrate: number | null
  score: number | null
  hasPr: boolean
}

export interface ActivitiesListResponse {
  items: ActivityListItem[]
  page: number
  perPage: number
  total: number
  sportTypes: string[]
}

export interface ActivityDetailBestEffort {
  id: number
  name: string | null
  distance: number | null
  elapsedTime: number | null
  movingTime: number | null
  startDate: string | null
  prRank: number | null
  prTime: number | null // best elapsed_time across all efforts on this distance
}

export interface ActivityDetailSegmentEffort {
  id: number
  segmentId: number
  name: string | null
  elapsedTime: number | null
  movingTime: number | null
  distance: number | null
  averageHeartrate: number | null
  maxHeartrate: number | null
  averageWatts: number | null
  prRank: number | null
  komRank: number | null
  startDate: string | null
  prTime: number | null // best elapsed_time across all efforts on this segment
}

export interface ActivityDetailSplit {
  split: number | null
  distance: number | null
  elapsedTime: number | null
  movingTime: number | null
  elevationDifference: number | null
  averageSpeed: number | null
  averageHeartrate: number | null
  averageGradeAdjustedSpeed: number | null
  paceZone: number | null
}

export interface SimilarActivity {
  id: number
  name: string | null
  startDate: string | null
  sportType: string | null
  distance: number | null
  movingTime: number | null
  totalElevationGain: number | null
  averageSpeed: number | null
  averageHeartrate: number | null
  score: number | null
  hasPr: boolean
  similarity: number // 0..1 Jaccard for 'segments', heuristic 0..1 for 'route'
  matchType: 'segments' | 'route'
  sharedSegments: number | null
}

export interface SimilarActivitiesResponse {
  items: SimilarActivity[]
  matchType: 'segments' | 'route' | 'none'
}

export interface ActivityDetailResponse {
  id: number
  name: string | null
  sportType: string | null
  startDate: string | null
  distance: number | null
  movingTime: number | null
  elapsedTime: number | null
  totalElevationGain: number | null
  averageSpeed: number | null
  maxSpeed: number | null
  averageHeartrate: number | null
  maxHeartrate: number | null
  averageCadence: number | null
  sufferScore: number | null
  score: number | null
  mapPolyline: string | null
  startLatlng: number[] | null
  private: boolean
  trainer: boolean
  commute: boolean
  bestEfforts: ActivityDetailBestEffort[]
  segmentEfforts: ActivityDetailSegmentEffort[]
  splits: ActivityDetailSplit[]
}
