export interface ActivityStreamsResponse {
  activityId: number
  time: number[] | null
  distance: number[] | null
  altitude: number[] | null
  heartrate: number[] | null
  velocitySmooth: number[] | null
  cadence: number[] | null
  watts: number[] | null
  gradeSmooth: number[] | null
  fetchedAt: string
}
