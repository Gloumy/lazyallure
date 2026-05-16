export interface RecordEntry {
  name: string
  slug: string
  distance: number | null
  bestTime: number | null
  bestDate: string | null
  activityId: number
  activityName: string | null
  sportType: string | null
  attempts: number
}

export interface RecordsListResponse {
  items: RecordEntry[]
}

export interface RecordHistoryAttempt {
  effortId: number
  activityId: number
  activityName: string | null
  sportType: string | null
  date: string | null
  elapsedTime: number | null
  movingTime: number | null
  distance: number | null
  prRank: number | null
}

export interface RecordHistoryResponse {
  name: string
  slug: string
  distance: number | null
  bestTime: number | null
  attempts: RecordHistoryAttempt[]
}
