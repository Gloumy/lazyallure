export interface HeatmapItem {
  id: number
  sportType: string | null
  polyline: string
}

export interface HeatmapResponse {
  items: HeatmapItem[]
}
