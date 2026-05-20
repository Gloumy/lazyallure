<script setup lang="ts">
import type { SegmentsListResponse, SegmentListItem } from '~~/shared/types/segments'

useHead({ title: 'Segments' })

type SortKey = 'recent' | 'pr' | 'attempts'

const route = useRoute()
const router = useRouter()

const sort = ref<SortKey>(((route.query.sort as SortKey) || 'recent'))
const activityType = ref<string>(typeof route.query.activityType === 'string' ? route.query.activityType : '')

const { data, pending } = await useFetch<SegmentsListResponse>('/api/segments')

watch([sort, activityType], () => {
  router.replace({
    query: {
      ...(sort.value !== 'recent' ? { sort: sort.value } : {}),
      ...(activityType.value ? { activityType: activityType.value } : {}),
    },
  })
})

const filteredSorted = computed<SegmentListItem[]>(() => {
  if (!data.value) return []
  let items = data.value.items
  if (activityType.value) {
    items = items.filter((i) => i.activityType === activityType.value)
  }
  const copy = [...items]
  if (sort.value === 'pr') {
    copy.sort((a, b) => (a.prTime ?? Number.POSITIVE_INFINITY) - (b.prTime ?? Number.POSITIVE_INFINITY))
  } else if (sort.value === 'attempts') {
    copy.sort((a, b) => b.attempts - a.attempts)
  } else {
    copy.sort((a, b) => {
      const da = a.lastAttemptDate ? Date.parse(a.lastAttemptDate) : 0
      const db = b.lastAttemptDate ? Date.parse(b.lastAttemptDate) : 0
      return db - da
    })
  }
  return copy
})
</script>

<template>
  <div class="segments">
    <header>
      <h1>Segments</h1>
      <p v-if="data" class="muted">{{ filteredSorted.length }} segments</p>
    </header>

    <section class="filters card">
      <div class="field">
        <label>Sport</label>
        <select v-model="activityType">
          <option value="">Tous</option>
          <option v-for="t in data?.activityTypes ?? []" :key="t" :value="t">
            {{ formatSportType(t) }}
          </option>
        </select>
      </div>

      <div class="field">
        <label>Tri</label>
        <select v-model="sort">
          <option value="recent">Récent</option>
          <option value="pr">PR (plus rapide)</option>
          <option value="attempts">Passages (plus fréquent)</option>
        </select>
      </div>
    </section>

    <p v-if="pending && !data" class="muted">Chargement…</p>

    <p v-else-if="filteredSorted.length === 0" class="card muted">
      Aucun segment ne correspond — vérifie ton filtre, ou attends le backfill.
    </p>

    <div v-else class="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Segment</th>
            <th>Distance</th>
            <th>Pente</th>
            <th>PR</th>
            <th>Passages</th>
            <th>Dernier</th>
            <th>KOM</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="seg in filteredSorted" :key="seg.id">
            <td class="seg-name">
              <NuxtLink :to="`/segments/${seg.id}`">
                {{ seg.name || 'Sans nom' }}
              </NuxtLink>
              <div class="muted small">{{ formatSportType(seg.activityType) }}</div>
            </td>
            <td>{{ formatDistance(seg.distance) }}</td>
            <td>{{ seg.averageGrade != null ? `${seg.averageGrade.toFixed(1)} %` : '—' }}</td>
            <td class="pr">{{ formatDuration(seg.prTime) }}</td>
            <td>{{ seg.attempts }}</td>
            <td>{{ formatDate(seg.lastAttemptDate) }}</td>
            <td>
              <span v-if="seg.hasKom" class="badge kom">KOM</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.segments {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 1100px;
}

header h1 { margin-bottom: $space-1; }
.muted { color: $color-text-muted; margin: 0; }
.muted.small { font-size: $fs-xs; }

.filters {
  display: flex;
  gap: $space-4;
}

.field {
  display: flex;
  flex-direction: column;
  gap: $space-1;

  label {
    font-size: $fs-xs;
    color: $color-text-muted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  select {
    background: $color-surface-alt;
    color: $color-text;
    border: 1px solid $color-border;
    border-radius: $radius-sm;
    padding: $space-2 $space-3;
    font: inherit;
    min-width: 180px;

    &:focus {
      outline: none;
      border-color: $color-primary;
    }
  }
}

.table-wrap {
  padding: 0;
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;

  th, td {
    text-align: left;
    padding: $space-3 $space-4;
    border-bottom: 1px solid $color-border;
    font-size: $fs-sm;
  }

  th {
    font-weight: $fw-semibold;
    color: $color-text-muted;
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    background: $color-surface-alt;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr:hover {
    background: $color-surface-alt;
  }
}

.seg-name a {
  color: $color-text;
  font-weight: $fw-medium;

  &:hover { color: $color-primary; }
}

.pr {
  font-weight: $fw-semibold;
  color: $color-primary;
}

.badge {
  display: inline-block;
  font-size: $fs-xs;
  font-weight: $fw-bold;
  padding: 2px $space-2;
  border-radius: $radius-pill;

  &.kom {
    background: $color-warn;
    color: #0a0a0a;
  }
}
</style>
