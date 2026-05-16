<script setup lang="ts">
import { Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import { fr } from 'date-fns/locale'

registerChart()

interface Attempt {
  date: string | null
  elapsedTime: number | null
  prRank?: number | null
}

const props = defineProps<{
  attempts: Attempt[]
}>()

const chartData = computed<ChartData<'line'>>(() => {
  const valid = props.attempts
    .filter((a): a is Attempt & { date: string; elapsedTime: number } =>
      a.date != null && a.elapsedTime != null,
    )
    .map((a) => ({ ...a, ts: Date.parse(a.date) }))
    .sort((a, b) => a.ts - b.ts)

  const allPoints = valid.map((a) => ({ x: a.ts, y: a.elapsedTime }))

  // Staircase of best-so-far times.
  let bestSoFar = Number.POSITIVE_INFINITY
  const progression: Array<{ x: number; y: number }> = []
  for (const a of valid) {
    if (a.elapsedTime < bestSoFar) {
      bestSoFar = a.elapsedTime
      progression.push({ x: a.ts, y: a.elapsedTime })
    }
  }
  // Extend the last best to today so the line reads as "still current".
  if (progression.length > 0) {
    progression.push({ x: Date.now(), y: progression[progression.length - 1]!.y })
  }

  return {
    datasets: [
      {
        label: 'Meilleur temps',
        data: progression,
        borderColor: '#fc5200',
        backgroundColor: 'transparent',
        stepped: 'after' as const,
        pointRadius: 5,
        pointBackgroundColor: '#fc5200',
        pointBorderColor: '#0f1115',
        pointBorderWidth: 2,
        borderWidth: 2,
        order: 1,
      },
      {
        label: 'Tentatives',
        data: allPoints,
        showLine: false,
        pointRadius: 4,
        pointBackgroundColor: 'rgba(138, 144, 154, 0.6)',
        pointBorderColor: 'rgba(232, 235, 239, 0.2)',
        pointBorderWidth: 1,
        order: 2,
      },
    ],
  }
})

const chartOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  parsing: false as const,
  interaction: { mode: 'nearest', intersect: false },
  scales: {
    x: {
      type: 'time' as const,
      time: {
        unit: pickUnit.value,
        tooltipFormat: 'd MMM yyyy',
        displayFormats: {
          day: 'd MMM',
          week: 'd MMM',
          month: 'MMM yy',
          quarter: 'MMM yy',
          year: 'yyyy',
        },
      },
      adapters: {
        date: { locale: fr },
      },
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { maxTicksLimit: 8 },
    },
    y: {
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: {
        callback: (v) => formatDuration(Number(v)),
      },
    },
  },
  plugins: {
    legend: { labels: { usePointStyle: true } },
    tooltip: {
      callbacks: {
        title: (items) => {
          const ts = Number(items[0]!.parsed.x)
          return formatDate(new Date(ts).toISOString())
        },
        label: (item) => `${item.dataset.label} : ${formatDuration(Number(item.parsed.y))}`,
      },
    },
  },
}))

// Pick a sensible time unit based on the span of attempts
const pickUnit = computed<'day' | 'week' | 'month' | 'year'>(() => {
  const valid = props.attempts
    .map((a) => (a.date ? Date.parse(a.date) : NaN))
    .filter((n) => Number.isFinite(n))
  if (valid.length < 2) return 'month'
  const span = Math.max(...valid) - Math.min(...valid)
  const days = span / 86400000
  if (days <= 90) return 'week'
  if (days <= 730) return 'month'
  return 'year'
})
</script>

<template>
  <div class="progression-chart">
    <Line :data="chartData" :options="chartOptions" />
  </div>
</template>

<style lang="scss" scoped>
.progression-chart {
  position: relative;
  height: 320px;
}
</style>
