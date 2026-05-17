<script setup lang="ts">
import { Bar, Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { ActivityDetailSplit } from '~~/shared/types/activities'

registerChart()

const props = defineProps<{
  splits: ActivityDetailSplit[]
  sportType: string | null
}>()

const PACE_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun', 'Hike', 'Walk'])
const isPaceSport = computed(() => PACE_SPORTS.has(props.sportType ?? ''))

// Strava's split `averageSpeed` is computed from elapsed time (includes stops),
// so a km with a 2-min red light reads as a ridiculously slow split. Prefer the
// moving-time-based pace when `movingTime` and `distance` are present, then
// drop residual "stopped" samples with a speed threshold.
const STOPPED_SPEED_PACE = 0.5
const STOPPED_SPEED_OTHER = 0.8
function splitSpeedMs(s: ActivityDetailSplit): number | null {
  if (s.distance != null && s.movingTime != null && s.movingTime > 0) {
    return s.distance / s.movingTime
  }
  return s.averageSpeed
}
function isMoving(speedMs: number): boolean {
  return speedMs >= (isPaceSport.value ? STOPPED_SPEED_PACE : STOPPED_SPEED_OTHER)
}

const labels = computed(() => props.splits.map((s) => String(s.split ?? '?')))

const hasHR = computed(() => props.splits.some((s) => s.averageHeartrate != null))
const hasElevation = computed(() =>
  props.splits.some((s) => s.elevationDifference != null),
)

// Allure (min/km) si course/marche, vitesse (km/h) sinon.
const paceChart = computed<ChartData<'bar'>>(() => ({
  labels: labels.value,
  datasets: [
    {
      label: isPaceSport.value ? 'Allure' : 'Vitesse',
      data: props.splits.map((s) => {
        const speed = splitSpeedMs(s)
        if (speed == null || speed <= 0 || !isMoving(speed)) return null
        return isPaceSport.value ? 1000 / speed / 60 : speed * 3.6
      }) as number[],
      backgroundColor: '#fc5200',
      borderRadius: 3,
    },
  ],
}))

const paceOptions = computed<ChartOptions<'bar'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    x: {
      grid: { display: false },
      title: { display: true, text: 'Km', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      // Pour l'allure : valeurs basses = rapide. On garde l'axe naturel mais
      // les barres "courtes" sont visuellement "bonnes". Pour la vitesse : barres hautes = bon.
      ticks: {
        callback: (v) => {
          const n = Number(v)
          if (isPaceSport.value) {
            const min = Math.floor(n)
            const sec = Math.round((n - min) * 60)
            return `${min}:${String(sec).padStart(2, '0')}`
          }
          return `${n.toFixed(0)} km/h`
        },
      },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (item) => {
          const v = Number(item.parsed.y)
          if (isPaceSport.value) {
            const min = Math.floor(v)
            const sec = Math.round((v - min) * 60)
            return `Allure : ${min}:${String(sec).padStart(2, '0')} /km`
          }
          return `Vitesse : ${v.toFixed(1)} km/h`
        },
      },
    },
  },
}))

const hrChart = computed<ChartData<'line'>>(() => ({
  labels: labels.value,
  datasets: [
    {
      label: 'FC',
      data: props.splits.map((s) => s.averageHeartrate) as Array<number | null>,
      borderColor: '#ef4444',
      backgroundColor: 'rgba(239, 68, 68, 0.15)',
      fill: true,
      tension: 0.3,
      pointRadius: 3,
      pointBackgroundColor: '#ef4444',
      borderWidth: 2,
    },
  ],
}))

const hrOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    x: {
      grid: { display: false },
      title: { display: true, text: 'Km', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${v} bpm` },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (item) => `FC : ${Math.round(Number(item.parsed.y))} bpm`,
      },
    },
  },
}

// Profil altimétrique : cumul des elevation_difference depuis le départ.
const elevationProfile = computed(() => {
  let cumul = 0
  return props.splits.map((s) => {
    cumul += s.elevationDifference ?? 0
    return Math.round(cumul)
  })
})

const elevationChart = computed<ChartData<'line'>>(() => ({
  labels: labels.value,
  datasets: [
    {
      label: 'Altitude relative',
      data: elevationProfile.value,
      borderColor: '#4ade80',
      backgroundColor: 'rgba(74, 222, 128, 0.2)',
      fill: 'origin',
      tension: 0.35,
      pointRadius: 0,
      borderWidth: 2,
    },
  ],
}))

const elevationOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    x: {
      grid: { display: false },
      title: { display: true, text: 'Km', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${v} m` },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (item) => `Altitude : ${item.parsed.y} m`,
        afterLabel: (item) => {
          const idx = item.dataIndex
          const delta = props.splits[idx]?.elevationDifference
          if (delta == null) return ''
          const sign = delta > 0 ? '+' : ''
          return `Δ ${sign}${Math.round(delta)} m`
        },
      },
    },
  },
}
</script>

<template>
  <div class="splits-charts">
    <div class="chart-block">
      <h3>{{ isPaceSport ? 'Allure' : 'Vitesse' }}</h3>
      <div class="chart">
        <Bar :data="paceChart" :options="paceOptions" />
      </div>
    </div>

    <div v-if="hasHR" class="chart-block">
      <h3>Fréquence cardiaque</h3>
      <div class="chart">
        <Line :data="hrChart" :options="hrOptions" />
      </div>
    </div>

    <div v-if="hasElevation" class="chart-block">
      <h3>Profil altimétrique</h3>
      <div class="chart">
        <Line :data="elevationChart" :options="elevationOptions" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.splits-charts {
  display: flex;
  flex-direction: column;
  gap: $space-5;
}

.chart-block h3 {
  font-size: $fs-xs;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: $color-text-muted;
  font-weight: $fw-semibold;
  margin-bottom: $space-2;
}

.chart {
  position: relative;
  height: 220px;
}
</style>
