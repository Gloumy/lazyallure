import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  TimeScale,
  Tooltip,
} from 'chart.js'
import 'chartjs-adapter-date-fns'

let registered = false

export function registerChart(): void {
  if (registered) return
  ChartJS.register(
    CategoryScale,
    LinearScale,
    TimeScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Tooltip,
    Legend,
    Filler,
  )
  ChartJS.defaults.color = '#8a909a'
  ChartJS.defaults.borderColor = '#2a2f3a'
  ChartJS.defaults.font.family =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  registered = true
}

export const SPORT_COLORS: Record<string, string> = {
  Run: '#fc5200',
  TrailRun: '#ef4444',
  VirtualRun: '#f97316',
  Ride: '#4ade80',
  MountainBikeRide: '#10b981',
  GravelRide: '#22c55e',
  VirtualRide: '#a3e635',
  EBikeRide: '#84cc16',
  Swim: '#06b6d4',
  Hike: '#f59e0b',
  Walk: '#a78bfa',
  NordicSki: '#60a5fa',
  AlpineSki: '#3b82f6',
  Rowing: '#ec4899',
  Workout: '#94a3b8',
  WeightTraining: '#64748b',
  Yoga: '#c084fc',
}

const FALLBACK_PALETTE = [
  '#fc5200',
  '#4ade80',
  '#06b6d4',
  '#f59e0b',
  '#a78bfa',
  '#ec4899',
  '#60a5fa',
  '#84cc16',
]

export function colorForSport(sportType: string, index = 0): string {
  return SPORT_COLORS[sportType] ?? FALLBACK_PALETTE[index % FALLBACK_PALETTE.length]!
}
