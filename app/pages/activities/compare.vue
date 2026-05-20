<script setup lang="ts">
import { Bar, Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { ActivityDetailResponse } from '~~/shared/types/activities'
import type { ActivityStreamsResponse } from '~~/shared/types/streams'

registerChart()

useHead({ title: 'Comparaison' })

const route = useRoute()

const ids = computed<number[]>(() => {
  const raw = route.query.ids
  const str = Array.isArray(raw) ? raw[0] : raw
  if (typeof str !== 'string') return []
  return str
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
})

interface ComparedActivity {
  detail: ActivityDetailResponse
  streams: ActivityStreamsResponse | null
}

const { data, pending, error } = await useAsyncData<ComparedActivity[]>(
  'activities-compare',
  async () => {
    if (ids.value.length === 0) return []
    return Promise.all(
      ids.value.map(async (id) => {
        const detail = await $fetch<ActivityDetailResponse>(`/api/activities/${id}`)
        let streams: ActivityStreamsResponse | null = null
        try {
          streams = await $fetch<ActivityStreamsResponse>(`/api/activities/${id}/streams`)
        }
        catch {
          streams = null
        }
        return { detail, streams }
      }),
    )
  },
  { watch: [ids] },
)

const PACE_SPORTS = new Set(['Run', 'TrailRun', 'VirtualRun', 'Hike', 'Walk'])
const isPaceSport = computed(() =>
  (data.value ?? []).every((c) => PACE_SPORTS.has(c.detail.sportType ?? '')),
)

// Speed below which we treat samples as "stopped" — drops the 900:00/km pace
// spikes caused by red lights, waiting at the start, tying a shoe, etc.
// 0.5 m/s ≈ 33:20/km for pace sports; 0.8 m/s ≈ 2.9 km/h for the rest.
const STOPPED_SPEED_PACE = 0.5
const STOPPED_SPEED_OTHER = 0.8
function isMoving(speedMs: number): boolean {
  return speedMs >= (isPaceSport.value ? STOPPED_SPEED_PACE : STOPPED_SPEED_OTHER)
}

const PALETTE = [
  '#fc5200',
  '#4ade80',
  '#06b6d4',
  '#f59e0b',
  '#a78bfa',
  '#ec4899',
  '#60a5fa',
  '#84cc16',
]
function colorFor(index: number): string {
  return PALETTE[index % PALETTE.length]!
}

const tracks = computed(() =>
  (data.value ?? [])
    .map((c, i) => ({
      polyline: c.detail.mapPolyline,
      color: colorFor(i),
      label: shortLabel(c.detail),
    }))
    .filter((t): t is { polyline: string; color: string; label: string } => Boolean(t.polyline)),
)
const hasTracks = computed(() => tracks.value.length > 0)

function shortLabel(a: ActivityDetailResponse): string {
  const date = formatDate(a.startDate)
  if (a.name) return `${date} · ${a.name}`
  return date
}

// Shared distance grid (km) so all streams align on the same X — required for
// `interaction.mode: 'index'` to show every activity's value at the cursor.
const STREAM_SAMPLES = 400

const maxDistanceKm = computed(() => {
  let max = 0
  for (const c of data.value ?? []) {
    const d = c.streams?.distance
    if (!d || d.length === 0) continue
    const last = d[d.length - 1]
    if (last != null && last > max) max = last
  }
  return max / 1000
})

const grid = computed<number[]>(() => {
  const maxKm = maxDistanceKm.value
  if (maxKm <= 0) return []
  const n = STREAM_SAMPLES
  return Array.from({ length: n }, (_, i) => (i / (n - 1)) * maxKm)
})

// Linear interpolation of `values` (indexed by `distance` in meters) onto the
// shared grid (in km). Returns null past the activity's end.
function resampleStream(
  distance: number[] | null | undefined,
  values: Array<number | null> | number[] | null | undefined,
  gridKm: number[],
  transform: (v: number) => number | null,
): Array<number | null> {
  if (!distance || !values || distance.length === 0 || values.length === 0) {
    return gridKm.map(() => null)
  }
  const out: Array<number | null> = []
  const last = distance[distance.length - 1] ?? 0
  for (const g of gridKm) {
    const target = g * 1000
    if (target > last) { out.push(null); continue }
    // Binary search for the first index where distance[i] >= target.
    let lo = 0
    let hi = distance.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if ((distance[mid] ?? 0) < target) lo = mid + 1
      else hi = mid
    }
    const idx = lo
    const v1 = values[idx] as number | null | undefined
    if (idx === 0) {
      out.push(v1 == null ? null : transform(v1))
      continue
    }
    const v0 = values[idx - 1] as number | null | undefined
    const x0 = distance[idx - 1] ?? 0
    const x1 = distance[idx] ?? x0
    if (v0 == null || v1 == null) {
      const v = v0 ?? v1 ?? null
      out.push(v == null ? null : transform(v))
      continue
    }
    const span = x1 - x0
    const t = span > 0 ? (target - x0) / span : 0
    out.push(transform(v0 + (v1 - v0) * t))
  }
  return out
}

const hasSpeed = computed(() =>
  (data.value ?? []).some((c) => (c.streams?.velocitySmooth?.length ?? 0) > 0),
)
const hasHR = computed(() =>
  (data.value ?? []).some((c) => (c.streams?.heartrate?.length ?? 0) > 0),
)
const hasAltitude = computed(() =>
  (data.value ?? []).some((c) => (c.streams?.altitude?.length ?? 0) > 0),
)

const gridLabels = computed(() => grid.value.map((km) => km.toFixed(2)))

const speedChart = computed<ChartData<'line'>>(() => ({
  labels: gridLabels.value,
  datasets: (data.value ?? [])
    .map((c, i) => ({
      label: shortLabel(c.detail),
      data: resampleStream(
        c.streams?.distance,
        c.streams?.velocitySmooth,
        grid.value,
        (v) => {
          if (!v || v <= 0 || !isMoving(v)) return null
          return isPaceSport.value ? 1000 / v / 60 : v * 3.6
        },
      ),
      borderColor: colorFor(i),
      backgroundColor: colorFor(i),
      tension: 0.2,
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 1.5,
      fill: false,
      spanGaps: true,
    }))
    .filter((d) => d.data.some((v) => v != null)),
}))

const speedOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index' as const, intersect: false, axis: 'x' as const },
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
      ticks: {
        callback: (v) => {
          const idx = Math.round(Number(v))
          return gridLabels.value[idx] ?? ''
        },
      },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      reverse: isPaceSport.value,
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
    legend: { display: true, position: 'bottom' as const, labels: { boxWidth: 12 } },
    tooltip: {
      mode: 'index' as const,
      intersect: false,
      callbacks: {
        title: (items) => {
          const idx = items[0]!.dataIndex
          return `Km ${gridLabels.value[idx] ?? ''}`
        },
        label: (item) => {
          const v = Number(item.parsed.y)
          const prefix = item.dataset.label ?? ''
          if (isPaceSport.value) {
            const min = Math.floor(v)
            const sec = Math.round((v - min) * 60)
            return `${prefix} — ${min}:${String(sec).padStart(2, '0')} /km`
          }
          return `${prefix} — ${v.toFixed(1)} km/h`
        },
      },
    },
  },
}))

const hrChart = computed<ChartData<'line'>>(() => ({
  labels: gridLabels.value,
  datasets: (data.value ?? [])
    .map((c, i) => ({
      label: shortLabel(c.detail),
      data: resampleStream(
        c.streams?.distance,
        c.streams?.heartrate,
        grid.value,
        (v) => (v > 0 ? v : null),
      ),
      borderColor: colorFor(i),
      backgroundColor: colorFor(i),
      tension: 0.2,
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 1.5,
      fill: false,
      spanGaps: true,
    }))
    .filter((d) => d.data.some((v) => v != null)),
}))

const hrOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index' as const, intersect: false, axis: 'x' as const },
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
      ticks: {
        callback: (v) => {
          const idx = Math.round(Number(v))
          return gridLabels.value[idx] ?? ''
        },
      },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${v} bpm` },
    },
  },
  plugins: {
    legend: { display: true, position: 'bottom' as const, labels: { boxWidth: 12 } },
    tooltip: {
      mode: 'index' as const,
      intersect: false,
      callbacks: {
        title: (items) => {
          const idx = items[0]!.dataIndex
          return `Km ${gridLabels.value[idx] ?? ''}`
        },
        label: (item) => {
          const prefix = item.dataset.label ?? ''
          return `${prefix} — ${Math.round(Number(item.parsed.y))} bpm`
        },
      },
    },
  },
}))

const altitudeChart = computed<ChartData<'line'>>(() => ({
  labels: gridLabels.value,
  datasets: (data.value ?? [])
    .map((c, i) => ({
      label: shortLabel(c.detail),
      data: resampleStream(
        c.streams?.distance,
        c.streams?.altitude,
        grid.value,
        (v) => v,
      ),
      borderColor: colorFor(i),
      backgroundColor: colorFor(i),
      tension: 0.25,
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 1.5,
      fill: false,
      spanGaps: true,
    }))
    .filter((d) => d.data.some((v) => v != null)),
}))

const altitudeOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index' as const, intersect: false, axis: 'x' as const },
  scales: {
    x: {
      type: 'linear' as const,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      title: { display: true, text: 'Distance (km)', color: '#8a909a' },
      ticks: {
        callback: (v) => {
          const idx = Math.round(Number(v))
          return gridLabels.value[idx] ?? ''
        },
      },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${Math.round(Number(v))} m` },
    },
  },
  plugins: {
    legend: { display: true, position: 'bottom' as const, labels: { boxWidth: 12 } },
    tooltip: {
      mode: 'index' as const,
      intersect: false,
      callbacks: {
        title: (items) => {
          const idx = items[0]!.dataIndex
          return `Km ${gridLabels.value[idx] ?? ''}`
        },
        label: (item) => {
          const prefix = item.dataset.label ?? ''
          return `${prefix} — ${Math.round(Number(item.parsed.y))} m`
        },
      },
    },
  },
}))

const hasSplits = computed(() =>
  (data.value ?? []).some((c) => (c.detail.splits?.length ?? 0) > 0),
)

const splitsHasHR = computed(() =>
  (data.value ?? []).some((c) =>
    (c.detail.splits ?? []).some((s) => s.averageHeartrate != null),
  ),
)

const maxSplits = computed(() =>
  Math.max(0, ...(data.value ?? []).map((c) => c.detail.splits?.length ?? 0)),
)

const splitLabels = computed(() =>
  Array.from({ length: maxSplits.value }, (_, i) => String(i + 1)),
)

// Strava's split `averageSpeed` is computed from elapsed time (includes stops),
// so a km with a 2-min red light reads as a ridiculously slow split. Prefer the
// moving-time-based pace when both `movingTime` and `distance` are present.
function splitSpeedMs(s: { distance: number | null; movingTime: number | null; averageSpeed: number | null }): number | null {
  if (s.distance != null && s.movingTime != null && s.movingTime > 0) {
    return s.distance / s.movingTime
  }
  return s.averageSpeed
}

const splitPaceChart = computed<ChartData<'bar'>>(() => ({
  labels: splitLabels.value,
  datasets: (data.value ?? [])
    .map((c, i) => {
      const splits = c.detail.splits ?? []
      const dataPoints: Array<number | null> = Array.from(
        { length: maxSplits.value },
        (_, idx) => {
          const s = splits[idx]
          if (!s) return null
          const speed = splitSpeedMs(s)
          if (speed == null || speed <= 0 || !isMoving(speed)) return null
          return isPaceSport.value ? 1000 / speed / 60 : speed * 3.6
        },
      )
      return {
        label: shortLabel(c.detail),
        data: dataPoints,
        backgroundColor: colorFor(i),
        borderRadius: 3,
      }
    })
    .filter((d) => d.data.some((v) => v != null)),
}))

const splitPaceOptions = computed<ChartOptions<'bar'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index' as const, intersect: false, axis: 'x' as const },
  scales: {
    x: {
      grid: { display: false },
      title: { display: true, text: 'Km', color: '#8a909a' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      reverse: isPaceSport.value,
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
    legend: { display: true, position: 'bottom' as const, labels: { boxWidth: 12 } },
    tooltip: {
      callbacks: {
        title: (items) => `Km ${items[0]!.label}`,
        label: (item) => {
          const v = Number(item.parsed.y)
          const prefix = item.dataset.label ?? ''
          if (isPaceSport.value) {
            const min = Math.floor(v)
            const sec = Math.round((v - min) * 60)
            return `${prefix} — ${min}:${String(sec).padStart(2, '0')} /km`
          }
          return `${prefix} — ${v.toFixed(1)} km/h`
        },
      },
    },
  },
}))

const splitHrChart = computed<ChartData<'line'>>(() => ({
  labels: splitLabels.value,
  datasets: (data.value ?? [])
    .map((c, i) => {
      const splits = c.detail.splits ?? []
      const dataPoints: Array<number | null> = Array.from(
        { length: maxSplits.value },
        (_, idx) => splits[idx]?.averageHeartrate ?? null,
      )
      return {
        label: shortLabel(c.detail),
        data: dataPoints,
        borderColor: colorFor(i),
        backgroundColor: colorFor(i),
        tension: 0.3,
        pointRadius: 3,
        pointBackgroundColor: colorFor(i),
        borderWidth: 2,
        fill: false,
        spanGaps: true,
      }
    })
    .filter((d) => d.data.some((v) => v != null)),
}))

const splitHrOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index' as const, intersect: false, axis: 'x' as const },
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
    legend: { display: true, position: 'bottom' as const, labels: { boxWidth: 12 } },
    tooltip: {
      callbacks: {
        title: (items) => `Km ${items[0]!.label}`,
        label: (item) => {
          const prefix = item.dataset.label ?? ''
          return `${prefix} — ${Math.round(Number(item.parsed.y))} bpm`
        },
      },
    },
  },
}

interface StatRow {
  label: string
  values: (string)[]
}

const stats = computed<StatRow[]>(() => {
  const items = data.value ?? []
  if (items.length === 0) return []
  return [
    { label: 'Distance', values: items.map((c) => formatDistance(c.detail.distance)) },
    { label: 'Durée', values: items.map((c) => formatDuration(c.detail.movingTime)) },
    { label: 'D+', values: items.map((c) => formatElevation(c.detail.totalElevationGain)) },
    { label: 'Allure moy.', values: items.map((c) => formatPace(c.detail.averageSpeed, c.detail.sportType)) },
    { label: 'FC moy.', values: items.map((c) => formatHeartRate(c.detail.averageHeartrate)) },
    { label: 'FC max', values: items.map((c) => formatHeartRate(c.detail.maxHeartrate)) },
    { label: 'Score', values: items.map((c) => formatScore(c.detail.score)) },
    { label: 'Suffer Score', values: items.map((c) => formatScore(c.detail.sufferScore)) },
  ]
})
</script>

<template>
  <div class="compare">
    <header class="page-header">
      <div class="title">
        <NuxtLink to="/activities" class="back">← Activités</NuxtLink>
        <h1>Comparaison</h1>
        <span v-if="data" class="total muted">{{ data.length }} activités</span>
      </div>
    </header>

    <section v-if="error" class="card">
      <p class="muted">Impossible de charger les activités sélectionnées.</p>
    </section>

    <section v-else-if="ids.length < 2" class="card">
      <p class="muted">Sélectionnez au moins 2 activités depuis la liste pour les comparer.</p>
    </section>

    <section v-else-if="pending && !data" class="card">
      <p class="muted">Chargement…</p>
    </section>

    <template v-else-if="data && data.length > 0">
      <section class="cards-grid">
        <NuxtLink
          v-for="(c, i) in data"
          :key="c.detail.id"
          :to="`/activities/${c.detail.id}`"
          class="card a-card"
        >
          <span class="color-dot" :style="{ background: colorFor(i) }"></span>
          <div class="a-name">{{ c.detail.name || 'Sans nom' }}</div>
          <div class="a-meta muted">
            <span class="sport-icon" aria-hidden="true">{{ sportIcon(c.detail.sportType) }}</span>
            <span>{{ formatDate(c.detail.startDate) }}</span>
          </div>
        </NuxtLink>
      </section>

      <div class="main-grid">
        <section v-if="hasTracks" class="card map-card">
          <CompareTracksMap :tracks="tracks" />
        </section>

        <section class="card stats-card">
          <h2>Stats</h2>
          <div class="stats-scroll">
            <table class="stats-table">
              <thead>
                <tr>
                  <th></th>
                  <th v-for="(c, i) in data" :key="c.detail.id">
                    <span class="color-dot" :style="{ background: colorFor(i) }"></span>
                    {{ formatDate(c.detail.startDate) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in stats" :key="row.label">
                  <th class="row-label">{{ row.label }}</th>
                  <td v-for="(v, i) in row.values" :key="i">{{ v }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section v-if="!hasSpeed && !hasHR && !hasAltitude && !hasSplits" class="card">
        <p class="muted">
          Aucune donnée de courbe disponible pour ces activités — les statistiques ci-dessus restent comparables.
        </p>
      </section>

      <div v-else class="charts-grid">
        <section v-if="hasSpeed" class="card">
          <h2>{{ isPaceSport ? 'Allure' : 'Vitesse' }}</h2>
          <div class="chart">
            <Line :data="speedChart" :options="speedOptions" />
          </div>
        </section>

        <section v-if="hasHR" class="card">
          <h2>Fréquence cardiaque</h2>
          <div class="chart">
            <Line :data="hrChart" :options="hrOptions" />
          </div>
        </section>

        <section v-if="hasAltitude" class="card">
          <h2>Profil altimétrique</h2>
          <div class="chart">
            <Line :data="altitudeChart" :options="altitudeOptions" />
          </div>
        </section>

        <template v-if="hasSplits">
          <section class="card">
            <h2>Splits — {{ isPaceSport ? 'allure' : 'vitesse' }} par km</h2>
            <div class="chart">
              <Bar :data="splitPaceChart" :options="splitPaceOptions" />
            </div>
          </section>

          <section v-if="splitsHasHR" class="card">
            <h2>Splits — FC moyenne par km</h2>
            <div class="chart">
              <Line :data="splitHrChart" :options="splitHrOptions" />
            </div>
          </section>
        </template>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.compare {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.muted { color: $color-text-muted; margin: 0; }

.page-header {
  display: flex;
  align-items: baseline;
  gap: $space-4;

  .title {
    display: flex;
    align-items: baseline;
    gap: $space-3;
  }
  .back {
    color: $color-text-muted;
    font-size: $fs-sm;

    &:hover { color: $color-text; }
  }
  h1 { margin: 0; font-size: $fs-2xl; }
  .total { font-size: $fs-sm; }
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: $space-3;
}

.a-card {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  color: $color-text;
  position: relative;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  background: $color-surface;
  padding: $space-3 $space-4 $space-3 $space-5;
  transition: border-color 120ms ease;

  &:hover { border-color: $color-primary; color: $color-text; }

  .a-name {
    font-weight: $fw-semibold;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .a-meta {
    display: flex;
    align-items: center;
    gap: $space-2;
    font-size: $fs-sm;

    .sport-icon { font-size: $fs-base; line-height: 1; }
  }
}

.color-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  vertical-align: middle;
  margin-right: $space-2;
}

.a-card .color-dot {
  position: absolute;
  left: $space-3;
  top: 50%;
  transform: translateY(-50%);
  margin: 0;
}

// Map + Stats side by side on wide screens — the stats table can grow tall
// with many metrics, so it benefits from a fixed-width column next to the map.
.main-grid {
  display: grid;
  gap: $space-4;
  grid-template-columns: minmax(0, 1fr);

  @media (min-width: $bp-xl) {
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    align-items: start;
  }
}

.map-card {
  padding: 0;
  overflow: hidden;

  :deep(.compare-map) {
    height: 540px;
    border-radius: 0;
  }
}

.stats-card {
  padding: $space-4;

  h2 { margin-bottom: $space-3; }
}

.stats-scroll { overflow-x: auto; }

.stats-table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;

  th, td {
    text-align: right;
    padding: $space-2 $space-3;
    border-bottom: 1px solid $color-border;
    font-size: $fs-sm;
    white-space: nowrap;
  }

  thead th {
    font-weight: $fw-semibold;
    color: $color-text-muted;
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    text-align: right;
    background: transparent;
  }

  .row-label {
    text-align: left;
    color: $color-text-muted;
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-weight: $fw-semibold;
  }

  tbody tr:last-child td,
  tbody tr:last-child th { border-bottom: none; }
}

// Charts in a 2-column grid — speed/HR/altitude/splits each get a half-row
// instead of taking the full viewport width.
.charts-grid {
  display: grid;
  gap: $space-4;
  grid-template-columns: minmax(0, 1fr);

  @media (min-width: $bp-xl) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.card h2 {
  margin-bottom: $space-3;
}

.chart {
  position: relative;
  height: 280px;
}
</style>
