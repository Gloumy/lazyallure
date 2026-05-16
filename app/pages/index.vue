<script setup lang="ts">
import { Bar } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { DashboardResponse } from '~~/shared/types/dashboard'

registerChart()

interface MeResponse {
  id: string
  firstname: string | null
  lastname: string | null
  backfillDone: boolean
  backfillStatus: 'idle' | 'running' | 'error'
  backfillError: string | null
}

const { data: me, refresh: refreshMe } = await useFetch<MeResponse>('/api/auth/me')
const { data: dash, refresh: refreshDash } = await useFetch<DashboardResponse>('/api/dashboard')

const needsBackfill = computed(() => me.value && !me.value.backfillDone)
const isRunning = computed(() => me.value?.backfillStatus === 'running')
const hasError = computed(() => me.value?.backfillStatus === 'error')

let pollTimer: ReturnType<typeof setInterval> | null = null

function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(async () => {
    await refreshMe()
    if (!isRunning.value) {
      stopPolling()
      await refreshDash()
    }
  }, 3000)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

async function startBackfill() {
  await $fetch('/api/backfill', { method: 'POST' })
  await refreshMe()
  startPolling()
}

onMounted(() => {
  if (isRunning.value) startPolling()
})

onBeforeUnmount(stopPolling)

const formIndicator = computed(() => {
  if (!dash.value) return { label: '—', tone: 'idle' }
  const tsb = dash.value.current.tsb
  if (tsb > 5) return { label: 'Frais', tone: 'ok' }
  if (tsb < -10) return { label: 'Fatigué', tone: 'warn' }
  return { label: 'En forme', tone: 'neutral' }
})

const hasData = computed(() => (dash.value?.stats.totalActivities ?? 0) > 0)

const scoreDelta = computed(() =>
  dash.value
    ? computeDelta(dash.value.week.score, dash.value.week.scorePrev)
    : { text: '', baseline: '', tone: 'idle' as const },
)
const activitiesDelta = computed(() =>
  dash.value
    ? computeDelta(dash.value.week.activities, dash.value.week.activitiesPrev)
    : { text: '', baseline: '', tone: 'idle' as const },
)

const selectedSport = ref<string | null>(null)
const currentSport = computed(() => {
  const stats = dash.value?.sportStats ?? []
  if (stats.length === 0) return null
  return stats.find((s) => s.key === selectedSport.value) ?? stats[0]!
})

watch(
  () => dash.value?.sportStats,
  (stats) => {
    if (stats && stats.length > 0 && !selectedSport.value) {
      selectedSport.value = stats[0]!.key
    }
  },
  { immediate: true },
)

const weeklyChartData = computed<ChartData<'bar'>>(() => {
  const w = dash.value?.weeklyActivity ?? []
  return {
    labels: w.map((p) => p.weekStart.slice(5)),
    datasets: [
      {
        type: 'bar' as const,
        label: 'Activités',
        data: w.map((p) => p.activities),
        backgroundColor: '#fc5200',
        borderRadius: 4,
        yAxisID: 'y',
      },
      {
        type: 'line' as const,
        label: 'Score',
        data: w.map((p) => Math.round(p.score)),
        borderColor: '#4ade80',
        backgroundColor: 'transparent',
        yAxisID: 'y1',
        tension: 0.3,
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: '#4ade80',
      },
    ],
  }
})

const weeklyChartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  scales: {
    x: { grid: { display: false } },
    y: {
      position: 'left',
      beginAtZero: true,
      grid: { color: 'rgba(42, 47, 58, 0.5)' },
      ticks: { precision: 0 },
      title: { display: true, text: 'Activités', color: '#8a909a' },
    },
    y1: {
      position: 'right',
      beginAtZero: true,
      grid: { display: false },
      title: { display: true, text: 'Score', color: '#8a909a' },
    },
  },
  plugins: {
    legend: { labels: { usePointStyle: true } },
  },
}
</script>

<template>
  <div class="dashboard">
    <header>
      <h1>
        <template v-if="dash?.greeting.firstname">
          Salut {{ dash.greeting.firstname }}
        </template>
        <template v-else>Dashboard</template>
      </h1>
      <p v-if="dash?.lastActivity" class="muted">
        Dernière activité {{ formatDate(dash.lastActivity.startDate) }} ·
        {{ formatSportType(dash.lastActivity.sportType) }}
      </p>
    </header>

    <!-- Backfill banner -->
    <section v-if="needsBackfill" class="card banner">
      <template v-if="isRunning">
        <h2>Backfill en cours…</h2>
        <p class="muted">
          Strava limite à 1 appel/seconde — environ 8 min pour ~465 activités. Tu peux fermer cette page.
        </p>
        <div class="spinner" />
      </template>

      <template v-else-if="hasError">
        <h2>Backfill interrompu</h2>
        <p class="error-msg">{{ me?.backfillError || 'Erreur inconnue. Regarde les logs serveur.' }}</p>
        <button class="primary" @click="startBackfill">Réessayer</button>
      </template>

      <template v-else>
        <h2>Importer ton historique Strava</h2>
        <p class="muted">
          Tu n'as pas encore lancé le backfill. ~8 minutes pour 465 activités.
        </p>
        <button class="primary" @click="startBackfill">Lancer le backfill</button>
      </template>
    </section>

    <!-- Real dashboard -->
    <template v-if="dash && hasData">
      <section class="stats">
        <div class="card stat">
          <div class="s-value">{{ formatNumber(dash.stats.totalActivities) }}</div>
          <div class="s-label">Activités</div>
        </div>
        <div class="card stat">
          <div class="s-value">{{ formatDistance(dash.stats.totalDistance) }}</div>
          <div class="s-label">Distance totale</div>
        </div>
        <div class="card stat">
          <div class="s-value">{{ formatElevation(dash.stats.totalElevation) }}</div>
          <div class="s-label">D+ total</div>
        </div>
        <div class="card stat">
          <div class="s-value">{{ formatDuration(dash.stats.totalMovingTime) }}</div>
          <div class="s-sub muted">{{ formatHoursTotal(dash.stats.totalMovingTime) }}</div>
          <div class="s-label">Temps total</div>
        </div>
      </section>

      <section class="grid-2">
        <div class="card form">
          <h2>Forme du jour</h2>
          <div class="form-grid">
            <div class="f-cell">
              <span class="f-value ctl">{{ dash.current.ctl.toFixed(1) }}</span>
              <span class="f-label">CTL · 42j</span>
            </div>
            <div class="f-cell">
              <span class="f-value atl">{{ dash.current.atl.toFixed(1) }}</span>
              <span class="f-label">ATL · 7j</span>
            </div>
            <div class="f-cell">
              <span class="f-value tsb">{{ dash.current.tsb.toFixed(1) }}</span>
              <span class="f-label">
                TSB · <span class="tone" :class="formIndicator.tone">{{ formIndicator.label }}</span>
              </span>
            </div>
          </div>
          <NuxtLink to="/load" class="more muted">Voir l'historique →</NuxtLink>
        </div>

        <div class="card week-card">
          <h2>Cette semaine</h2>
          <div class="week-grid">
            <div class="w-cell">
              <div class="w-value">{{ formatNumber(dash.week.score) }}</div>
              <div class="w-label">Score</div>
              <div v-if="scoreDelta.text" class="w-delta" :class="scoreDelta.tone">
                {{ scoreDelta.text }}
              </div>
              <div v-if="scoreDelta.baseline" class="w-baseline muted">
                {{ scoreDelta.baseline }}
              </div>
            </div>
            <div class="w-cell">
              <div class="w-value">{{ formatNumber(dash.week.activities) }}</div>
              <div class="w-label">Activités</div>
              <div v-if="activitiesDelta.text" class="w-delta" :class="activitiesDelta.tone">
                {{ activitiesDelta.text }}
              </div>
              <div v-if="activitiesDelta.baseline" class="w-baseline muted">
                {{ activitiesDelta.baseline }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section v-if="dash.sportStats.length > 0" class="card">
        <div class="sport-header">
          <h2>Statistiques par sport</h2>
          <div class="sport-tabs">
            <button
              v-for="cat in dash.sportStats"
              :key="cat.key"
              class="sport-tab"
              :class="{ active: cat.key === currentSport?.key }"
              @click="selectedSport = cat.key"
            >
              {{ cat.label }}
            </button>
          </div>
        </div>

        <div v-if="currentSport" class="sport-grid">
          <div class="sport-block">
            <h3>4 dernières semaines</h3>
            <dl>
              <div>
                <dt>Activités/semaine</dt>
                <dd>{{ formatDecimal(currentSport.weekly.activitiesPerWeek) }}</dd>
              </div>
              <div>
                <dt>Distance moy./sem.</dt>
                <dd>{{ formatDistance(currentSport.weekly.distancePerWeek) }}</dd>
              </div>
              <div>
                <dt>Durée moy./sem.</dt>
                <dd>{{ formatDuration(currentSport.weekly.durationPerWeek) }}</dd>
              </div>
              <div>
                <dt>D+ moy./sem.</dt>
                <dd>{{ formatElevation(currentSport.weekly.elevationPerWeek) }}</dd>
              </div>
            </dl>
          </div>

          <div class="sport-block">
            <h3>{{ currentSport.currentYear.year }}</h3>
            <dl>
              <div>
                <dt>Activités</dt>
                <dd>{{ formatNumber(currentSport.currentYear.activities) }}</dd>
              </div>
              <div>
                <dt>Distance</dt>
                <dd>{{ formatDistance(currentSport.currentYear.distance) }}</dd>
              </div>
              <div>
                <dt>Temps</dt>
                <dd>{{ formatDuration(currentSport.currentYear.duration) }}</dd>
              </div>
              <div>
                <dt>Dénivelé</dt>
                <dd>{{ formatElevation(currentSport.currentYear.elevation) }}</dd>
              </div>
            </dl>
          </div>

          <div class="sport-block">
            <h3>De tout temps</h3>
            <dl>
              <div>
                <dt>Activités</dt>
                <dd>{{ formatNumber(currentSport.allTime.activities) }}</dd>
              </div>
              <div>
                <dt>Distance</dt>
                <dd>{{ formatDistance(currentSport.allTime.distance) }}</dd>
              </div>
              <div>
                <dt>Temps</dt>
                <dd>{{ formatDuration(currentSport.allTime.duration) }}</dd>
              </div>
              <div>
                <dt>Dénivelé</dt>
                <dd>{{ formatElevation(currentSport.allTime.elevation) }}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section class="card">
        <h2>Activité sur l'année</h2>
        <ActivityHeatmap :days="dash.calendarHeatmap" />
      </section>

      <section class="card">
        <h2>12 dernières semaines</h2>
        <div class="weekly-chart">
          <Bar :data="weeklyChartData" :options="weeklyChartOptions" />
        </div>
      </section>

      <section class="grid-2-asym">
        <div v-if="dash.lastActivity" class="card last-activity">
          <h2>Dernière activité</h2>
          <NuxtLink :to="`/activities/${dash.lastActivity.id}`" class="last-link">
            <div class="last-name">{{ dash.lastActivity.name || 'Sans nom' }}</div>
            <div class="muted last-meta">
              {{ formatDateTime(dash.lastActivity.startDate) }} ·
              {{ formatSportType(dash.lastActivity.sportType) }}
              <span v-if="dash.lastActivity.hasPr" class="badge">PR</span>
            </div>
            <div class="last-metrics">
              <div class="metric">
                <span class="m-value">{{ formatDistance(dash.lastActivity.distance) }}</span>
                <span class="m-label">distance</span>
              </div>
              <div class="metric">
                <span class="m-value">{{ formatDuration(dash.lastActivity.movingTime) }}</span>
                <span class="m-label">durée</span>
              </div>
              <div class="metric">
                <span class="m-value">{{ formatElevation(dash.lastActivity.totalElevationGain) }}</span>
                <span class="m-label">D+</span>
              </div>
              <div class="metric">
                <span class="m-value">{{ formatPace(dash.lastActivity.averageSpeed, dash.lastActivity.sportType) }}</span>
                <span class="m-label">allure</span>
              </div>
              <div class="metric">
                <span class="m-value">{{ formatHeartRate(dash.lastActivity.averageHeartrate) }}</span>
                <span class="m-label">FC moy.</span>
              </div>
              <div class="metric">
                <span class="m-value">{{ formatScore(dash.lastActivity.score) }}</span>
                <span class="m-label">score</span>
              </div>
            </div>
          </NuxtLink>
        </div>

        <div class="card recent-prs">
          <h2>PRs récents</h2>
          <p v-if="dash.recentPrs.length === 0" class="muted">
            Aucun PR récent.
          </p>
          <ul v-else class="pr-list">
            <li v-for="pr in dash.recentPrs" :key="pr.effortId">
              <NuxtLink :to="`/records/${pr.slug}`" class="pr-link">
                <div class="pr-name">{{ pr.name }}</div>
                <div class="pr-time">{{ formatDuration(pr.elapsedTime) }}</div>
                <div class="pr-date muted">{{ formatDate(pr.date) }}</div>
              </NuxtLink>
            </li>
          </ul>
          <NuxtLink to="/records" class="more muted">Tous les records →</NuxtLink>
        </div>
      </section>
    </template>

    <section v-else-if="dash && !needsBackfill" class="card">
      <h2>Pas encore d'activités</h2>
      <p class="muted">
        Le backfill est marqué comme terminé mais aucune activité n'est en base.
        Tu peux relancer depuis <NuxtLink to="/settings">Paramètres</NuxtLink>.
      </p>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 1100px;
}

header h1 { margin-bottom: $space-1; }
.muted { color: $color-text-muted; margin: 0; }

.card h2 { margin-bottom: $space-3; }

// Backfill banner
.banner {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  align-items: flex-start;
}

.primary {
  padding: $space-2 $space-5;
  background: $color-primary;
  color: white;
  border-radius: $radius-md;
  font-weight: $fw-semibold;

  &:hover { background: $color-primary-hover; }
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid $color-border;
  border-top-color: $color-primary;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-msg {
  color: $color-danger;
  margin: 0;
  font-size: $fs-sm;
  line-height: $lh-normal;
}

// Stats row
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: $space-3;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: $space-1;

  .s-value {
    font-size: $fs-2xl;
    font-weight: $fw-bold;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }
  .s-sub {
    font-size: $fs-sm;
    font-variant-numeric: tabular-nums;
    margin-top: -2px;
  }
  .s-label {
    font-size: $fs-xs;
    color: $color-text-muted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
}

// Two-column rows
.grid-2 {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: $space-3;
}

.grid-2-asym {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: $space-3;
}

@media (max-width: $bp-lg) {
  .grid-2, .grid-2-asym {
    grid-template-columns: 1fr;
  }
}

// Form card
.form-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-3;
  margin-bottom: $space-3;
}

.f-cell {
  display: flex;
  flex-direction: column;
  gap: $space-1;

  .f-value {
    font-size: $fs-2xl;
    font-weight: $fw-bold;
    font-variant-numeric: tabular-nums;

    &.ctl { color: $color-accent; }
    &.atl { color: $color-danger; }
    &.tsb { color: $color-primary; }
  }

  .f-label {
    font-size: $fs-xs;
    color: $color-text-muted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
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

.more {
  font-size: $fs-sm;

  &:hover { color: $color-text; }
}

// Week card (score + activities with deltas)
.week-card { display: flex; flex-direction: column; }

.week-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
}

.w-cell {
  display: flex;
  flex-direction: column;
  gap: $space-1;
}

.w-value {
  font-size: $fs-3xl;
  font-weight: $fw-bold;
  font-variant-numeric: tabular-nums;
  color: $color-primary;
  letter-spacing: -0.02em;
  line-height: 1;
}

.w-label {
  font-size: $fs-xs;
  color: $color-text-muted;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.w-delta {
  margin-top: $space-2;
  font-size: $fs-sm;
  font-weight: $fw-semibold;
  font-variant-numeric: tabular-nums;

  &.up { color: $color-accent; }
  &.down { color: $color-danger; }
  &.idle { color: $color-text-muted; }
}

.w-baseline {
  font-size: $fs-xs;
}

.weekly-chart {
  position: relative;
  height: 280px;
}

// Per-sport stats
.sport-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: $space-4;
  gap: $space-3;
  flex-wrap: wrap;

  h2 { margin: 0; }
}

.sport-tabs {
  display: flex;
  gap: $space-1;
  background: $color-surface-alt;
  border-radius: $radius-md;
  padding: 3px;
}

.sport-tab {
  padding: $space-1 $space-3;
  border-radius: $radius-sm;
  font-size: $fs-sm;
  font-weight: $fw-medium;
  color: $color-text-muted;
  transition: background 120ms ease, color 120ms ease;

  &:hover { color: $color-text; }

  &.active {
    background: $color-surface;
    color: $color-text;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  }
}

.sport-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: $space-5;
}

.sport-block {
  display: flex;
  flex-direction: column;
  gap: $space-2;

  h3 {
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: $color-text-muted;
    font-weight: $fw-semibold;
    margin-bottom: $space-2;
    padding-bottom: $space-2;
    border-bottom: 1px solid $color-border;
  }

  dl {
    display: flex;
    flex-direction: column;
    gap: $space-2;
    margin: 0;

    > div {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: $space-3;
    }

    dt {
      font-size: $fs-sm;
      color: $color-text-muted;
    }

    dd {
      margin: 0;
      font-weight: $fw-semibold;
      font-variant-numeric: tabular-nums;
      font-size: $fs-sm;
    }
  }
}

// Last activity
.last-link {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  color: $color-text;

  &:hover { color: $color-text; }
}

.last-name {
  font-size: $fs-lg;
  font-weight: $fw-semibold;
}

.last-meta {
  display: flex;
  align-items: center;
  gap: $space-2;
  font-size: $fs-sm;
}

.last-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
  gap: $space-3;
  margin-top: $space-3;
  padding-top: $space-3;
  border-top: 1px solid $color-border;
}

.metric {
  display: flex;
  flex-direction: column;

  .m-value {
    font-weight: $fw-semibold;
    font-size: $fs-sm;
    font-variant-numeric: tabular-nums;
  }
  .m-label {
    font-size: $fs-xs;
    color: $color-text-muted;
  }
}

.badge {
  background: $color-primary;
  color: white;
  font-size: $fs-xs;
  font-weight: $fw-bold;
  padding: 2px $space-2;
  border-radius: $radius-pill;
  letter-spacing: 0.04em;
}

// Recent PRs
.pr-list {
  list-style: none;
  margin: 0 0 $space-3 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.pr-link {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto auto;
  gap: 0 $space-2;
  padding: $space-2;
  border-radius: $radius-sm;
  color: $color-text;

  &:hover {
    background: $color-surface-alt;
    color: $color-text;
  }
}

.pr-name {
  font-size: $fs-sm;
  font-weight: $fw-semibold;
  grid-column: 1;
  grid-row: 1;
}

.pr-time {
  grid-column: 2;
  grid-row: 1 / 3;
  align-self: center;
  font-size: $fs-lg;
  font-weight: $fw-bold;
  color: $color-primary;
  font-variant-numeric: tabular-nums;
}

.pr-date {
  grid-column: 1;
  grid-row: 2;
  font-size: $fs-xs;
}
</style>
