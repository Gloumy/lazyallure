export interface LoadDayPoint {
  date: string
  score: number
  ctl: number
  atl: number
  tsb: number
}

export interface WeeklyDistancePoint {
  weekStart: string
  km: number
}

export interface SportDistributionEntry {
  sportType: string
  count: number
  totalDistance: number
  totalMovingTime: number
}

export interface LoadResponse {
  trainingLoad: LoadDayPoint[]
  weeklyDistance: WeeklyDistancePoint[]
  sportDistribution: SportDistributionEntry[]
  current: {
    ctl: number
    atl: number
    tsb: number
  }
}
