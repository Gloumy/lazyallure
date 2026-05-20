<script setup lang="ts">
import type { RecordHistoryResponse } from '~~/shared/types/records'

const route = useRoute()
const slug = computed(() => route.params.distance as string)

const { data, error } = await useFetch<RecordHistoryResponse>(
  () => `/api/records/${slug.value}`,
)

useHead({
  title: () => (data.value ? `${data.value.name} · Record` : 'Record'),
})

const sortedByTime = computed(() => {
  if (!data.value) return []
  return [...data.value.attempts]
    .filter((a) => a.elapsedTime != null)
    .sort((a, b) => (a.elapsedTime ?? 0) - (b.elapsedTime ?? 0))
    .slice(0, 10)
})

// Strava's stored pr_rank is the rank-at-time-of-activity, frozen forever.
// For a "current top 3" view, recompute by sorting all attempts by time.
const currentTopRanks = computed(() => {
  const map = new Map<number, 1 | 2 | 3>()
  if (!data.value) return map
  const sorted = [...data.value.attempts]
    .filter((a) => a.elapsedTime != null)
    .sort((a, b) => (a.elapsedTime ?? 0) - (b.elapsedTime ?? 0))
  for (let i = 0; i < Math.min(3, sorted.length); i++) {
    map.set(sorted[i]!.effortId, (i + 1) as 1 | 2 | 3)
  }
  return map
})
</script>

<template>
  <div v-if="error" class="card">
    <p class="muted">Distance introuvable.</p>
    <NuxtLink to="/records">← Retour</NuxtLink>
  </div>

  <div v-else-if="data" class="detail">
    <header>
      <NuxtLink to="/records" class="back">← Records</NuxtLink>
      <h1>{{ data.name }}</h1>
      <div class="meta muted">
        <span v-if="data.bestTime">PR : {{ formatDuration(data.bestTime) }}</span>
        <span v-if="data.attempts.length">·</span>
        <span>{{ data.attempts.length }} tentative{{ data.attempts.length > 1 ? 's' : '' }}</span>
      </div>
    </header>

    <section v-if="data.attempts.length > 1" class="card">
      <h2>Évolution</h2>
      <ProgressionChart :attempts="data.attempts" />
    </section>

    <section class="card">
      <h2>Top 10</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Date</th>
            <th>Activité</th>
            <th>Sport</th>
            <th>Temps</th>
            <th>PR</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(attempt, idx) in sortedByTime" :key="attempt.effortId">
            <td>{{ idx + 1 }}</td>
            <td>{{ formatDate(attempt.date) }}</td>
            <td>
              <NuxtLink :to="`/activities/${attempt.activityId}`">
                {{ attempt.activityName || 'Sans nom' }}
              </NuxtLink>
            </td>
            <td>{{ formatSportType(attempt.sportType) }}</td>
            <td class="time">{{ formatDuration(attempt.elapsedTime) }}</td>
            <td>
              <span v-if="idx < 3" class="badge" :class="`rank-${idx + 1}`">
                {{ idx === 0 ? 'PR' : `Top ${idx + 1}` }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="card">
      <h2>Chronologique</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Activité</th>
            <th>Temps</th>
            <th>PR</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="attempt in data.attempts" :key="attempt.effortId">
            <td>{{ formatDate(attempt.date) }}</td>
            <td>
              <NuxtLink :to="`/activities/${attempt.activityId}`">
                {{ attempt.activityName || 'Sans nom' }}
              </NuxtLink>
            </td>
            <td class="time">{{ formatDuration(attempt.elapsedTime) }}</td>
            <td>
              <span
                v-if="currentTopRanks.get(attempt.effortId)"
                class="badge"
                :class="`rank-${currentTopRanks.get(attempt.effortId)}`"
              >
                {{ currentTopRanks.get(attempt.effortId) === 1 ? 'PR' : `Top ${currentTopRanks.get(attempt.effortId)}` }}
              </span>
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
}

.muted { color: $color-text-muted; margin: 0; }
.hint { margin-bottom: $space-3; font-size: $fs-sm; }

.card h2 { margin-bottom: $space-3; }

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

  tbody tr:last-child td {
    border-bottom: none;
  }

  .time {
    font-weight: $fw-semibold;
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
}
</style>
