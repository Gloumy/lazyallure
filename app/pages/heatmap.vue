<script setup lang="ts">
import type { HeatmapResponse } from '~~/shared/types/heatmap'

useHead({ title: 'Heatmap' })

const { data, pending } = await useFetch<HeatmapResponse>('/api/heatmap')

const SPORT_CATEGORIES: Array<{ key: string; label: string; sportTypes: string[] }> = [
  { key: 'all', label: 'Tous', sportTypes: [] },
  { key: 'Run', label: 'Course', sportTypes: ['Run', 'TrailRun', 'VirtualRun'] },
  { key: 'Ride', label: 'Vélo', sportTypes: ['Ride', 'MountainBikeRide', 'GravelRide', 'VirtualRide', 'EBikeRide'] },
  { key: 'Hike', label: 'Marche', sportTypes: ['Hike', 'Walk'] },
]

const selectedCategory = ref<string>('all')

const filteredItems = computed(() => {
  if (!data.value) return []
  if (selectedCategory.value === 'all') return data.value.items
  const cat = SPORT_CATEGORIES.find((c) => c.key === selectedCategory.value)
  if (!cat) return data.value.items
  return data.value.items.filter((i) =>
    i.sportType && cat.sportTypes.includes(i.sportType),
  )
})

const availableCategories = computed(() => {
  if (!data.value) return [SPORT_CATEGORIES[0]!]
  const sportTypesPresent = new Set(
    data.value.items
      .map((i) => i.sportType)
      .filter((s): s is string => s !== null),
  )
  return SPORT_CATEGORIES.filter((cat) => {
    if (cat.key === 'all') return true
    return cat.sportTypes.some((st) => sportTypesPresent.has(st))
  })
})
</script>

<template>
  <div class="heatmap">
    <header>
      <div>
        <h1>Heatmap</h1>
        <p v-if="data" class="muted">
          {{ formatNumber(filteredItems.length) }} traces affichées
          <span v-if="selectedCategory !== 'all'">
            sur {{ formatNumber(data.items.length) }} au total
          </span>
        </p>
      </div>

      <div v-if="data" class="filters">
        <button
          v-for="cat in availableCategories"
          :key="cat.key"
          class="filter-tab"
          :class="{ active: cat.key === selectedCategory }"
          @click="selectedCategory = cat.key"
        >
          {{ cat.label }}
        </button>
      </div>
    </header>

    <div v-if="pending && !data" class="loading card muted">Chargement des traces…</div>

    <p v-else-if="data && data.items.length === 0" class="card muted">
      Aucune activité avec trace GPS en base. Lance le backfill ou attends qu'une
      activité GPS soit synchronisée.
    </p>

    <HeatmapMap v-else-if="data && filteredItems.length > 0" :items="filteredItems" />

    <p v-else class="card muted">
      Aucune trace ne correspond à ce filtre.
    </p>
  </div>
</template>

<style lang="scss" scoped>
.heatmap {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  max-width: 1400px;
}

header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: $space-4;
  flex-wrap: wrap;

  h1 { margin-bottom: $space-1; }
}

.muted { color: $color-text-muted; margin: 0; }

.filters {
  display: flex;
  gap: $space-1;
  background: $color-surface-alt;
  border-radius: $radius-md;
  padding: 3px;
}

.filter-tab {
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

.loading {
  height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
