export interface DashboardStats {
  totalActivities: number
  totalDistance: number // meters
  totalElevation: number // meters
  totalMovingTime: number // seconds
}

export interface DashboardForm {
  ctl: number
  atl: number
  tsb: number
}

export interface DashboardLastActivity {
  id: number
  name: string | null
  sportType: string | null
  startDate: string
  distance: number | null
  movingTime: number | null
  totalElevationGain: number | null
  averageHeartrate: number | null
  averageSpeed: number | null
  score: number | null
  hasPr: boolean
}

export interface DashboardRecentPr {
  effortId: number
  activityId: number
  activityName: string | null
  name: string
  slug: string
  elapsedTime: number
  date: string
  sportType: string | null
}

export interface DashboardWeekSummary {
  score: number
  activities: number
  scorePrev: number
  activitiesPrev: number
}

export interface WeeklyActivityPoint {
  weekStart: string // YYYY-MM-DD (Monday UTC)
  activities: number
  score: number
}

export interface CalendarHeatmapDay {
  date: string // YYYY-MM-DD (UTC)
  score: number
  activities: number
}

export interface DashboardResponse {
  greeting: {
    firstname: string | null
  }
  stats: DashboardStats
  current: DashboardForm
  week: DashboardWeekSummary
  weeklyActivity: WeeklyActivityPoint[]
  calendarHeatmap: CalendarHeatmapDay[]
  lastActivity: DashboardLastActivity | null
  recentPrs: DashboardRecentPr[]
}
