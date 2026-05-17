<script setup lang="ts">
import { Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { ActivityStreamsResponse } from '~~/shared/types/streams'

registerChart()

const props = defineProps<{
  streams: ActivityStreamsResponse
  sportType: string | null
}>()

const PACE_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun', 'Hike', 'Walk'])
const isPaceSport = computed(() => PACE_SPORTS.has(props.sportType ?? ''))

// Treat samples below these speeds as "stopped" — drops the 900:00/km pace
// spikes caused by red lights, waiting at the start, tying a shoe, etc.
const STOPPED_SPEED_PACE = 0.5 // ≈ 33:20/km for pace sports
const STOPPED_SPEED_OTHER = 0.8 // ≈ 2.9 km/h
function isMoving(speedMs: number): boolean {
  return speedMs >= (isPaceSport.value ? STOPPED_SPEED_PACE : STOPPED_SPEED_OTHER)
}

const distanceKm = computed(() => props.streams.distance?.map((d) => d / 1000) ?? [])

const hasHR = computed(() => (props.streams.heartrate?.length ?? 0) > 0)
const hasAltitude = computed(() => (props.streams.altitude?.length ?? 0) > 0)
const hasSpeed = computed(() => (props.streams.velocitySmooth?.length ?? 0) > 0)
const hasWatts = computed(() => (props.streams.watts?.length ?? 0) > 0)

function buildPoints<T>(values: T[] | null, transform: (v: T, i: number) => number | null): Array<{ x: number; y: number }> {
  if (!values) return []
  const km = distanceKm.value
  const result: Array<{ x: number; y: number }> = []
  for (let i = 0; i < values.length; i++) {
    const y = transform(values[i]!, i)
    if (y == null || !Number.isFinite(y)) continue
    const x = km[i]
    if (x == null) continue
    result.push({ x, y })
  }
  return result
}

const speedChart = computed<ChartData<'line'>>(() => ({
  datasets: [
    {
      label: isPaceSport.value ? 'Allure' : 'Vitesse',
      data: buildPoints(props.streams.velocitySmooth, (v) => {
        if (!v || v <= 0 || !isMoving(v)) return null
        return isPaceSport.value ? 1000 / v / 60 : v * 3.6
      }),
      borderColor: '#fc5200',
      backgroundColor: 'rgba(252, 82, 0, 0.15)',
      fill: true,
      tension: 0.2,
      pointRadius: 0,
      borderWidth: 1.5,
    },
  ],
}))

const speedOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  parsing: false as const,
  animation: false,
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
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
    decimation: { enabled: true, algorithm: 'lttb' as const, samples: 500 },
    tooltip: {
      callbacks: {
        title: (items) => `Km ${Number(items[0]!.parsed.x).toFixed(2)}`,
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
  datasets: [
    {
      label: 'FC',
      data: buildPoints(props.streams.heartrate, (v) => (v && v > 0 ? v : null)),
      borderColor: '#ef4444',
      backgroundColor: 'rgba(239, 68, 68, 0.15)',
      fill: true,
      tension: 0.2,
      pointRadius: 0,
      borderWidth: 1.5,
    },
  ],
}))

const hrOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  parsing: false as const,
  animation: false,
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${v} bpm` },
    },
  },
  plugins: {
    legend: { display: false },
    decimation: { enabled: true, algorithm: 'lttb' as const, samples: 500 },
    tooltip: {
      callbacks: {
        title: (items) => `Km ${Number(items[0]!.parsed.x).toFixed(2)}`,
        label: (item) => `FC : ${Math.round(Number(item.parsed.y))} bpm`,
      },
    },
  },
}

const altitudeChart = computed<ChartData<'line'>>(() => ({
  datasets: [
    {
      label: 'Altitude',
      data: buildPoints(props.streams.altitude, (v) => (v == null ? null : v)),
      borderColor: '#4ade80',
      backgroundColor: 'rgba(74, 222, 128, 0.2)',
      fill: 'origin',
      tension: 0.25,
      pointRadius: 0,
      borderWidth: 1.5,
    },
  ],
}))

const altitudeOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  parsing: false as const,
  animation: false,
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${Math.round(Number(v))} m` },
    },
  },
  plugins: {
    legend: { display: false },
    decimation: { enabled: true, algorithm: 'lttb' as const, samples: 500 },
    tooltip: {
      callbacks: {
        title: (items) => `Km ${Number(items[0]!.parsed.x).toFixed(2)}`,
        label: (item) => `Altitude : ${Math.round(Number(item.parsed.y))} m`,
      },
    },
  },
}

const wattsChart = computed<ChartData<'line'>>(() => ({
  datasets: [
    {
      label: 'Puissance',
      data: buildPoints(props.streams.watts, (v) => (v && v >= 0 ? v : null)),
      borderColor: '#a78bfa',
      backgroundColor: 'rgba(167, 139, 250, 0.15)',
      fill: true,
      tension: 0.2,
      pointRadius: 0,
      borderWidth: 1.5,
    },
  ],
}))

const wattsOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  parsing: false as const,
  animation: false,
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${v} W` },
    },
  },
  plugins: {
    legend: { display: false },
    decimation: { enabled: true, algorithm: 'lttb' as const, samples: 500 },
    tooltip: {
      callbacks: {
        title: (items) => `Km ${Number(items[0]!.parsed.x).toFixed(2)}`,
        label: (item) => `Puissance : ${Math.round(Number(item.parsed.y))} W`,
      },
    },
  },
}
</script>

<template>
  <div class="streams-charts">
    <div v-if="hasSpeed" class="chart-block">
      <h3>{{ isPaceSport ? 'Allure' : 'Vitesse' }}</h3>
      <div class="chart">
        <Line :data="speedChart" :options="speedOptions" />
      </div>
    </div>

    <div v-if="hasHR" class="chart-block">
      <h3>Fréquence cardiaque</h3>
      <div class="chart">
        <Line :data="hrChart" :options="hrOptions" />
      </div>
    </div>

    <div v-if="hasAltitude" class="chart-block">
      <h3>Profil altimétrique</h3>
      <div class="chart">
        <Line :data="altitudeChart" :options="altitudeOptions" />
      </div>
    </div>

    <div v-if="hasWatts" class="chart-block">
      <h3>Puissance</h3>
      <div class="chart">
        <Line :data="wattsChart" :options="wattsOptions" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.streams-charts {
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
