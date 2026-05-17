export interface HeatmapItem {
  id: number
  sportType: string | null
  polyline: string
  name: string | null
  startDate: string | null
  distance: number | null
  movingTime: number | null
}

export interface HeatmapResponse {
  items: HeatmapItem[]
}
