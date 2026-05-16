const PACE_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun', 'Hike', 'Walk'])

export function formatDistance(meters: number | null | undefined): string {
  if (meters == null) return '—'
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(2)} km`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return '—'
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}`
  return `${m}'${String(s).padStart(2, '0')}"`
}

export function formatElevation(meters: number | null | undefined): string {
  if (meters == null) return '—'
  return `${Math.round(meters)} m`
}

export function formatHeartRate(bpm: number | null | undefined): string {
  if (bpm == null) return '—'
  return `${Math.round(bpm)} bpm`
}

export function formatScore(score: number | null | undefined): string {
  if (score == null) return '—'
  return String(Math.round(score))
}

export function formatPace(
  speedMs: number | null | undefined,
  sportType: string | null | undefined,
): string {
  if (!speedMs || speedMs <= 0) return '—'
  if (sportType && PACE_SPORTS.has(sportType)) {
    const paceMinPerKm = 1000 / speedMs / 60
    const min = Math.floor(paceMinPerKm)
    const sec = Math.round((paceMinPerKm - min) * 60)
    return `${min}:${String(sec).padStart(2, '0')} /km`
  }
  return `${(speedMs * 3.6).toFixed(1)} km/h`
}

const DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const DATETIME_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return '—'
  return DATE_FORMATTER.format(d)
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return '—'
  return DATETIME_FORMATTER.format(d)
}

const SPORT_LABELS: Record<string, string> = {
  Run: 'Course',
  TrailRun: 'Trail',
  VirtualRun: 'Course virtuelle',
  Ride: 'Vélo route',
  MountainBikeRide: 'VTT',
  GravelRide: 'Gravel',
  VirtualRide: 'Home trainer',
  EBikeRide: 'VAE',
  Swim: 'Natation',
  Hike: 'Randonnée',
  Walk: 'Marche',
  NordicSki: 'Ski de fond',
  AlpineSki: 'Ski alpin',
  Rowing: 'Aviron',
  Workout: 'Renfo',
  WeightTraining: 'Muscu',
  Yoga: 'Yoga',
}

export function formatSportType(sportType: string | null | undefined): string {
  if (!sportType) return '—'
  return SPORT_LABELS[sportType] ?? sportType
}
