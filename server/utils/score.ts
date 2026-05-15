const MET_BY_SPORT: Record<string, number> = {
  Run: 8.0,
  TrailRun: 9.0,
  Ride: 5.5,
  MountainBikeRide: 6.5,
  GravelRide: 6.0,
  VirtualRide: 5.0,
  Swim: 6.0,
  Hike: 5.3,
  Walk: 3.5,
  NordicSki: 7.0,
  AlpineSki: 5.0,
  Rowing: 7.0,
  Workout: 4.5,
}

const DEFAULT_MET = 5.0

export function calculateScore(input: {
  sufferScore?: number | null
  sportType?: string | null
  movingTime?: number | null
}): number {
  if (input.sufferScore != null) return input.sufferScore
  const met = (input.sportType && MET_BY_SPORT[input.sportType]) ?? DEFAULT_MET
  const durationMinutes = (input.movingTime ?? 0) / 60
  return Math.round(durationMinutes * met)
}
