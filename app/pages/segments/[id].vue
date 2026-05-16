<script setup lang="ts">
import type { SegmentDetailResponse } from '~~/shared/types/segments'

const route = useRoute()
const id = computed(() => route.params.id as string)

const { data, error } = await useFetch<SegmentDetailResponse>(
  () => `/api/segments/${id.value}`,
)

const hasCoords = computed(() => {
  return Boolean(data.value?.startLatlng?.length || data.value?.endLatlng?.length)
})

// Strava's pr_rank is frozen at activity-time; recompute the current top 3
// from the efforts we have in DB.
const currentTopRanks = computed(() => {
  const map = new Map<number, 1 | 2 | 3>()
  if (!data.value) return map
  const sorted = [...data.value.efforts]
    .filter((e) => e.elapsedTime != null)
    .sort((a, b) => (a.elapsedTime ?? 0) - (b.elapsedTime ?? 0))
  for (let i = 0; i < Math.min(3, sorted.length); i++) {
    map.set(sorted[i]!.id, (i + 1) as 1 | 2 | 3)
  }
  return map
})
</script>

<template>
  <div v-if="error" class="card">
    <p class="muted">Segment introuvable.</p>
    <NuxtLink to="/segments">← Retour</NuxtLink>
  </div>

  <div v-else-if="data" class="detail">
    <header>
      <NuxtLink to="/segments" class="back">← Segments</NuxtLink>
      <h1>{{ data.name || 'Sans nom' }}</h1>
      <div class="meta muted">
        <span>{{ formatSportType(data.activityType) }}</span>
        <span v-if="data.distance">·</span>
        <span v-if="data.distance">{{ formatDistance(data.distance) }}</span>
        <span v-if="data.averageGrade != null">·</span>
        <span v-if="data.averageGrade != null">{{ data.averageGrade.toFixed(1) }} % moyenne</span>
      </div>
    </header>

    <section class="stats">
      <div class="stat">
        <div class="s-value">{{ formatDuration(data.prTime) }}</div>
        <div class="s-label">PR</div>
      </div>
      <div class="stat">
        <div class="s-value">{{ data.attempts }}</div>
        <div class="s-label">Passages</div>
      </div>
      <div class="stat">
        <div class="s-value">{{ formatDistance(data.distance) }}</div>
        <div class="s-label">Distance</div>
      </div>
      <div class="stat">
        <div class="s-value">{{ data.averageGrade != null ? `${data.averageGrade.toFixed(1)} %` : '—' }}</div>
        <div class="s-label">Pente moy.</div>
      </div>
      <div class="stat">
        <div class="s-value">{{ data.maximumGrade != null ? `${data.maximumGrade.toFixed(1)} %` : '—' }}</div>
        <div class="s-label">Pente max</div>
      </div>
      <div class="stat">
        <div class="s-value">{{ formatElevation(data.totalElevationGain) }}</div>
        <div class="s-label">D+</div>
      </div>
    </section>

    <section v-if="hasCoords" class="card">
      <h2>Localisation</h2>
      <ClientOnly>
        <SegmentMap :start-latlng="data.startLatlng" :end-latlng="data.endLatlng" />
        <template #fallback>
          <div class="map-fallback muted">Chargement de la carte…</div>
        </template>
      </ClientOnly>
      <p class="muted hint">
        Strava ne renvoie pas la trace complète du segment dans le détail d'activité —
        on affiche juste les points de départ et d'arrivée. Pour le tracé exact, un
        appel <code>GET /segments/{{ data.id }}</code> serait nécessaire.
      </p>
    </section>

    <section v-if="data.efforts.length > 1" class="card">
      <h2>Évolution</h2>
      <ProgressionChart
        :attempts="data.efforts.map((e) => ({
          date: e.activityDate,
          elapsedTime: e.elapsedTime,
          prRank: e.prRank,
        }))"
      />
    </section>

    <section class="card">
      <h2>Historique des efforts</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Activité</th>
            <th>Temps</th>
            <th>FC moy.</th>
            <th>Watts</th>
            <th>Rang</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in data.efforts" :key="e.id">
            <td>{{ formatDate(e.activityDate) }}</td>
            <td>
              <NuxtLink :to="`/activities/${e.activityId}`">
                {{ e.activityName || 'Sans nom' }}
              </NuxtLink>
            </td>
            <td class="time" :class="{ 'is-pr': e.elapsedTime === data.prTime }">
              {{ formatDuration(e.elapsedTime) }}
            </td>
            <td>{{ formatHeartRate(e.averageHeartrate) }}</td>
            <td>{{ e.averageWatts != null ? `${Math.round(e.averageWatts)} W` : '—' }}</td>
            <td>
              <span
                v-if="currentTopRanks.get(e.id)"
                class="badge"
                :class="`rank-${currentTopRanks.get(e.id)}`"
              >
                {{ currentTopRanks.get(e.id) === 1 ? 'PR' : `Top ${currentTopRanks.get(e.id)}` }}
              </span>
              <span v-else-if="e.komRank" class="badge kom">KOM {{ e.komRank }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 1000px;
}

.back {
  display: inline-block;
  margin-bottom: $space-2;
  color: $color-text-muted;
  font-size: $fs-sm;

  &:hover { color: $color-text; }
}

header h1 { margin-bottom: $space-2; }

.meta {
  display: flex;
  gap: $space-2;
  font-size: $fs-sm;
  flex-wrap: wrap;
}

.muted { color: $color-text-muted; margin: 0; }
.hint { margin-top: $space-3; font-size: $fs-sm; }

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: $space-3;
}

.stat {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  padding: $space-4;

  .s-value {
    font-size: $fs-xl;
    font-weight: $fw-semibold;
    font-variant-numeric: tabular-nums;
  }
  .s-label {
    font-size: $fs-xs;
    color: $color-text-muted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin-top: $space-1;
  }
}

.card h2 { margin-bottom: $space-3; }

.map-fallback {
  height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $color-surface-alt;
  border-radius: $radius-md;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;

  th, td {
    text-align: left;
    padding: $space-2 $space-3;
    border-bottom: 1px solid $color-border;
    font-size: $fs-sm;
  }

  th {
    font-weight: $fw-semibold;
    color: $color-text-muted;
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  tbody tr:last-child td { border-bottom: none; }

  .time {
    font-weight: $fw-semibold;
  }

  .time.is-pr {
    color: $color-primary;
  }
}

.badge {
  display: inline-block;
  background: $color-surface-alt;
  font-size: $fs-xs;
  font-weight: $fw-bold;
  padding: 2px $space-2;
  border-radius: $radius-pill;

  &.rank-1 { background: $color-primary; color: white; }
  &.rank-2, &.rank-3 { background: $color-accent; color: #0a0a0a; }
  &.kom { background: $color-warn; color: #0a0a0a; }
}

code {
  font-family: $font-mono;
  font-size: 0.9em;
  background: $color-surface-alt;
  padding: 1px 4px;
  border-radius: $radius-sm;
}
</style>
