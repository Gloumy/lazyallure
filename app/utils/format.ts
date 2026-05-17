const PACE_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun', 'Hike', 'Walk'])

const INT_FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const DEC1_FORMAT = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const KM_FORMAT = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatNumber(n: number | null | undefined): string {
  if (n == null) return '—'
  return INT_FORMAT.format(Math.round(n))
}

export function formatDecimal(n: number | null | undefined): string {
  if (n == null) return '—'
  return DEC1_FORMAT.format(n)
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters == null) return '—'
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${KM_FORMAT.format(meters / 1000)} km`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return '—'
  const total = Math.round(seconds)
  const days = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (days > 0) return `${days}j ${h}h${String(m).padStart(2, '0')}`
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}`
  return `${m}'${String(s).padStart(2, '0')}"`
}

// For accumulated totals — kept separate so big numbers still get the thousand
// separator (e.g. "1 234h56") even when the primary display switched to days.
export function formatHoursTotal(seconds: number | null | undefined): string {
  if (seconds == null) return '—'
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  return `${INT_FORMAT.format(h)}h${String(m).padStart(2, '0')}`
}

// Signed time delta — used to compare an effort to the PR.
// Positive = slower than PR (red), 0 = equals PR.
export function formatTimeDelta(diff: number | null | undefined): string {
  if (diff == null) return '—'
  const rounded = Math.round(diff)
  if (rounded === 0) return '='
  const total = Math.abs(rounded)
  const sign = rounded > 0 ? '+' : '−'
  if (total < 60) return `${sign}${total}"`
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${sign}${m}'${String(s).padStart(2, '0')}"`
}

export function formatElevation(meters: number | null | undefined): string {
  if (meters == null) return '—'
  return `${INT_FORMAT.format(Math.round(meters))} m`
}

export function formatHeartRate(bpm: number | null | undefined): string {
  if (bpm == null) return '—'
  return `${Math.round(bpm)} bpm`
}

export function formatScore(score: number | null | undefined): string {
  if (score == null) return '—'
  return INT_FORMAT.format(Math.round(score))
}

export interface DeltaInfo {
  text: string
  baseline: string
  tone: 'up' | 'down' | 'idle'
}

export function computeDelta(current: number, previous: number): DeltaInfo {
  if (previous === 0 && current === 0) {
    return { text: '—', baseline: '', tone: 'idle' }
  }
  if (previous === 0) {
    return { text: '+ nouveau', baseline: 'la semaine dernière était à 0', tone: 'up' }
  }
  const diff = current - previous
  if (diff === 0) {
    return { text: 'stable', baseline: `identique à ${formatNumber(previous)}`, tone: 'idle' }
  }
  const sign = diff > 0 ? '+' : '−'
  const tone = diff > 0 ? 'up' : 'down'
  if (Math.abs(previous) < 10) {
    // Small counts → show absolute delta
    return {
      text: `${sign}${Math.abs(diff)}`,
      baseline: `vs ${formatNumber(previous)} la sem. dernière`,
      tone,
    }
  }
  const pct = (diff / previous) * 100
  return {
    text: `${sign}${Math.round(Math.abs(pct))} %`,
    baseline: `vs ${formatNumber(previous)} la sem. dernière`,
    tone,
  }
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

const SPORT_ICONS: Record<string, string> = {
  Run: '🏃',
  TrailRun: '🥾',
  VirtualRun: '🏃',
  Ride: '🚴',
  MountainBikeRide: '🚵',
  GravelRide: '🚴',
  VirtualRide: '🚴',
  EBikeRide: '🚴',
  Swim: '🏊',
  Hike: '🥾',
  Walk: '🚶',
  NordicSki: '⛷️',
  AlpineSki: '🎿',
  Rowing: '🚣',
  Workout: '🏋️',
  WeightTraining: '💪',
  Yoga: '🧘',
  Badminton: '🏸',
  Tennis: '🎾',
  Golf: '⛳',
  Crossfit: '🏋️',
  Soccer: '⚽',
  Surfing: '🏄',
  Kayaking: '🛶',
}

export function sportIcon(sportType: string | null | undefined): string {
  if (!sportType) return '·'
  return SPORT_ICONS[sportType] ?? '·'
}
