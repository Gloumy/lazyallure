<script setup lang="ts">
import { Bar, Doughnut, Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { LoadResponse } from '~~/shared/types/load'

// Must run before any chart child component mounts — onMounted is too late.
registerChart()

useHead({ title: 'Charge' })

const { data, pending } = await useFetch<LoadResponse>('/api/load')

const formIndicator = computed(() => {
  if (!data.value) return { label: '—', tone: 'idle' }
  const tsb = data.value.current.tsb
  if (tsb > 5) return { label: 'Frais', tone: 'ok' }
  if (tsb < -10) return { label: 'Fatigué', tone: 'warn' }
  return { label: 'En forme', tone: 'neutral' }
})

const trainingLoadChart = computed<ChartData<'line'>>(() => {
  const tl = data.value?.trainingLoad ?? []
  return {
    labels: tl.map((d) => d.date),
    datasets: [
      {
        label: 'CTL (forme)',
        data: tl.map((d) => Number(d.ctl.toFixed(1))),
        borderColor: '#4ade80',
        backgroundColor: 'rgba(74, 222, 128, 0.15)',
        fill: true,
        tension: 0.25,
        pointRadius: 0,
        borderWidth: 2,
      },
      {
        label: 'ATL (fatigue)',
        data: tl.map((d) => Number(d.atl.toFixed(1))),
        borderColor: '#ef4444',
        backgroundColor: 'transparent',
        tension: 0.25,
        pointRadius: 0,
        borderWidth: 2,
      },
      {
        label: 'TSB (fraîcheur)',
        data: tl.map((d) => Number(d.tsb.toFixed(1))),
        borderColor: '#fc5200',
        backgroundColor: 'transparent',
        borderDash: [5, 4],
        tension: 0.25,
        pointRadius: 0,
        borderWidth: 2,
      },
    ],
  }
})

const trainingLoadOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: {
      ticks: { maxTicksLimit: 8, autoSkip: true },
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
    },
  },
  plugins: {
    legend: { labels: { usePointStyle: true } },
    tooltip: { padding: 10 },
  },
}

const weeklyChart = computed<ChartData<'bar'>>(() => {
  const w = data.value?.weeklyDistance ?? []
  return {
    labels: w.map((p) => p.weekStart.slice(5)), // MM-DD
    datasets: [
      {
        label: 'km',
        data: w.map((p) => Number(p.km.toFixed(1))),
        backgroundColor: '#fc5200',
        borderRadius: 4,
      },
    ],
  }
})

const weeklyOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    x: { grid: { display: false } },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { callback: (v) => `${v} km` },
    },
  },
  plugins: { legend: { display: false } },
}

const sportChart = computed<ChartData<'doughnut'>>(() => {
  const s = data.value?.sportDistribution ?? []
  return {
    labels: s.map((d) => formatSportType(d.sportType)),
    datasets: [
      {
        label: 'Temps',
        data: s.map((d) => Math.round(d.totalMovingTime / 60)), // minutes
        backgroundColor: s.map((d, i) => colorForSport(d.sportType, i)),
        borderColor: '#0f1115',
        borderWidth: 2,
      },
    ],
  }
})

const sportOptions: ChartOptions<'doughnut'> = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: '60%',
  plugins: {
    legend: { position: 'right', labels: { usePointStyle: true, padding: 12 } },
    tooltip: {
      callbacks: {
        label: (ctx) => {
          const minutes = ctx.parsed
          const h = Math.floor(minutes / 60)
          const m = minutes % 60
          return `${ctx.label} : ${h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`}`
        },
      },
    },
  },
}
</script>

<template>
  <div class="load">
    <header>
      <h1>Charge d'entraînement</h1>
      <p class="muted">
        Forme, fatigue et volume. CTL = moyenne 42 jours, ATL = moyenne 7 jours, TSB = CTL − ATL.
      </p>
    </header>

    <p v-if="pending && !data" class="muted">Chargement…</p>

    <template v-else-if="data">
      <section class="current">
        <div class="card metric ctl">
          <div class="m-value">{{ data.current.ctl.toFixed(1) }}</div>
          <div class="m-label">CTL · forme chronique</div>
        </div>
        <div class="card metric atl">
          <div class="m-value">{{ data.current.atl.toFixed(1) }}</div>
          <div class="m-label">ATL · fatigue aiguë</div>
        </div>
        <div class="card metric tsb">
          <div class="m-value">{{ data.current.tsb.toFixed(1) }}</div>
          <div class="m-label">
            TSB · <span class="tone" :class="formIndicator.tone">{{ formIndicator.label }}</span>
          </div>
        </div>
      </section>

      <section class="card">
        <h2>Forme · 6 derniers mois</h2>
        <div class="chart">
          <Line :data="trainingLoadChart" :options="trainingLoadOptions" />
        </div>
      </section>

      <section class="card">
        <h2>Distance · 16 dernières semaines</h2>
        <div class="chart">
          <Bar :data="weeklyChart" :options="weeklyOptions" />
        </div>
      </section>

      <section class="card">
        <h2>Répartition par sport · 90 derniers jours</h2>
        <div v-if="data.sportDistribution.length === 0" class="muted">
          Pas d'activité sur les 90 derniers jours.
        </div>
        <div v-else class="chart donut">
          <Doughnut :data="sportChart" :options="sportOptions" />
        </div>
      </section>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.load {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 1100px;
}

header h1 { margin-bottom: $space-1; }
.muted { color: $color-text-muted; margin: 0; }

.current {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: $space-3;
}

.metric {
  display: flex;
  flex-direction: column;
  gap: $space-1;

  .m-value {
    font-size: $fs-3xl;
    font-weight: $fw-bold;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }
  .m-label {
    font-size: $fs-xs;
    color: $color-text-muted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  &.ctl .m-value { color: $color-accent; }
  &.atl .m-value { color: $color-danger; }
  &.tsb .m-value { color: $color-primary; }
}

.tone {
  font-weight: $fw-bold;
  text-transform: none;
  letter-spacing: 0;

  &.ok { color: $color-accent; }
  &.warn { color: $color-warn; }
  &.neutral { color: $color-primary; }
  &.idle { color: $color-text-muted; }
}

.card h2 { margin-bottom: $space-3; }

.chart {
  position: relative;
  height: 320px;
}

.chart.donut {
  height: 300px;
}
</style>
