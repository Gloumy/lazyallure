export interface SegmentListItem {
  id: number
  name: string | null
  activityType: string | null
  distance: number | null
  averageGrade: number | null
  maximumGrade: number | null
  prTime: number | null
  attempts: number
  lastAttemptDate: string | null
  hasKom: boolean
}

export interface SegmentsListResponse {
  items: SegmentListItem[]
  activityTypes: string[]
}

export interface SegmentEffortRow {
  id: number
  activityId: number
  activityName: string | null
  activityDate: string | null
  elapsedTime: number | null
  movingTime: number | null
  averageHeartrate: number | null
  maxHeartrate: number | null
  averageWatts: number | null
  prRank: number | null
  komRank: number | null
}

export interface SegmentDetailResponse {
  id: number
  name: string | null
  activityType: string | null
  distance: number | null
  averageGrade: number | null
  maximumGrade: number | null
  elevationHigh: number | null
  elevationLow: number | null
  totalElevationGain: number | null
  startLatlng: number[] | null
  endLatlng: number[] | null
  prTime: number | null
  attempts: number
  lastAttemptDate: string | null
  efforts: SegmentEffortRow[]
}
