<script setup lang="ts">
import type { ActivitiesListResponse } from '~~/shared/types/activities'

const route = useRoute()
const router = useRouter()

const page = ref(toInt(route.query.page, 1))
const sportType = ref(toStr(route.query.sportType))
const from = ref(toStr(route.query.from))
const to = ref(toStr(route.query.to))
const prOnly = ref(route.query.prOnly === '1')
const q = ref(toStr(route.query.q))
const minDistance = ref(toStr(route.query.minDistance))
const maxDistance = ref(toStr(route.query.maxDistance))
const perPage = 25

function toInt(v: unknown, fallback: number): number {
  const n = Number(Array.isArray(v) ? v[0] : v)
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback
}
function toStr(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

const query = computed(() => ({
  page: page.value,
  perPage,
  ...(sportType.value ? { sportType: sportType.value } : {}),
  ...(from.value ? { from: from.value } : {}),
  ...(to.value ? { to: to.value } : {}),
  ...(prOnly.value ? { prOnly: '1' } : {}),
  ...(q.value ? { q: q.value } : {}),
  ...(minDistance.value ? { minDistance: minDistance.value } : {}),
  ...(maxDistance.value ? { maxDistance: maxDistance.value } : {}),
}))

const { data, pending } = await useFetch<ActivitiesListResponse>('/api/activities', { query })

// Sync filters back to the URL (no scroll, replace history entries)
watch(query, (next) => {
  router.replace({ query: next as Record<string, string | number> })
}, { deep: true })

// Reset page when filters change
watch([sportType, from, to, prOnly, q, minDistance, maxDistance], () => {
  page.value = 1
})

const totalPages = computed(() =>
  data.value ? Math.max(1, Math.ceil(data.value.total / data.value.perPage)) : 1,
)

function prevPage() {
  if (page.value > 1) page.value--
}
function nextPage() {
  if (page.value < totalPages.value) page.value++
}
function resetFilters() {
  sportType.value = ''
  from.value = ''
  to.value = ''
  prOnly.value = false
  q.value = ''
  minDistance.value = ''
  maxDistance.value = ''
  page.value = 1
}

// Selection — kept in a Set so it survives pagination and filter changes.
const selected = ref<Set<number>>(new Set())
function isSelected(id: number) {
  return selected.value.has(id)
}
function toggleSelected(id: number) {
  const next = new Set(selected.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selected.value = next
}
function clearSelection() {
  selected.value = new Set()
}
const selectedCount = computed(() => selected.value.size)
const canCompare = computed(() => selectedCount.value >= 2)
function goCompare() {
  if (!canCompare.value) return
  const ids = Array.from(selected.value).join(',')
  router.push({ path: '/activities/compare', query: { ids } })
}
</script>

<template>
  <div class="activities">
    <header>
      <h1>Activités</h1>
      <p v-if="data" class="muted">{{ data.total }} activités</p>
    </header>

    <section class="filters card">
      <div class="field grow">
        <label>Nom</label>
        <input v-model.trim="q" type="search" placeholder="Rechercher…" />
      </div>

      <div class="field">
        <label>Sport</label>
        <select v-model="sportType">
          <option value="">Tous</option>
          <option v-for="s in data?.sportTypes ?? []" :key="s" :value="s">
            {{ formatSportType(s) }}
          </option>
        </select>
      </div>

      <div class="field">
        <label>Du</label>
        <input v-model="from" type="date" />
      </div>

      <div class="field">
        <label>Au</label>
        <input v-model="to" type="date" />
      </div>

      <div class="field narrow">
        <label>Distance min (km)</label>
        <input v-model="minDistance" type="number" min="0" step="0.1" inputmode="decimal" />
      </div>

      <div class="field narrow">
        <label>Distance max (km)</label>
        <input v-model="maxDistance" type="number" min="0" step="0.1" inputmode="decimal" />
      </div>

      <div class="field checkbox">
        <label>
          <input v-model="prOnly" type="checkbox" />
          Avec PR seulement
        </label>
      </div>

      <button
        class="reset"
        :disabled="!sportType && !from && !to && !prOnly && !q && !minDistance && !maxDistance"
        @click="resetFilters"
      >
        Réinitialiser
      </button>
    </section>

    <section v-if="pending && !data" class="card">
      <p class="muted">Chargement…</p>
    </section>

    <section v-else-if="data && data.items.length === 0" class="card">
      <p class="muted">Aucune activité ne correspond aux filtres.</p>
    </section>

    <ul v-else-if="data" class="feed">
      <li
        v-for="item in data.items"
        :key="item.id"
        class="row"
        :class="{ 'is-selected': isSelected(item.id) }"
      >
        <label class="select-cell" :title="isSelected(item.id) ? 'Retirer de la comparaison' : 'Sélectionner pour comparer'">
          <input
            type="checkbox"
            :checked="isSelected(item.id)"
            @change="toggleSelected(item.id)"
          />
        </label>
        <NuxtLink :to="`/activities/${item.id}`" class="row-link">
          <div class="row-left">
            <div class="date">{{ formatDate(item.startDate) }}</div>
            <div class="sport muted">{{ formatSportType(item.sportType) }}</div>
          </div>
          <div class="row-mid">
            <div class="name">{{ item.name || 'Sans nom' }}</div>
            <span v-if="item.hasPr" class="badge">PR</span>
          </div>
          <div class="row-metrics">
            <div class="metric">
              <span class="m-value">{{ formatDistance(item.distance) }}</span>
              <span class="m-label">distance</span>
            </div>
            <div class="metric">
              <span class="m-value">{{ formatDuration(item.movingTime) }}</span>
              <span class="m-label">durée</span>
            </div>
            <div class="metric">
              <span class="m-value">{{ formatElevation(item.totalElevationGain) }}</span>
              <span class="m-label">D+</span>
            </div>
            <div class="metric">
              <span class="m-value">{{ formatPace(item.averageSpeed, item.sportType) }}</span>
              <span class="m-label">allure</span>
            </div>
            <div class="metric">
              <span class="m-value">{{ formatHeartRate(item.averageHeartrate) }}</span>
              <span class="m-label">FC moy.</span>
            </div>
            <div class="metric">
              <span class="m-value">{{ formatScore(item.score) }}</span>
              <span class="m-label">score</span>
            </div>
          </div>
        </NuxtLink>
      </li>
    </ul>

    <nav v-if="data && totalPages > 1" class="pagination">
      <button :disabled="page <= 1" @click="prevPage">← Précédent</button>
      <span class="muted">Page {{ page }} / {{ totalPages }}</span>
      <button :disabled="page >= totalPages" @click="nextPage">Suivant →</button>
    </nav>

    <Transition name="slide-up">
      <div v-if="selectedCount > 0" class="compare-bar">
        <span class="count">
          {{ selectedCount }} sélectionnée{{ selectedCount > 1 ? 's' : '' }}
        </span>
        <span v-if="!canCompare" class="hint muted">
          Sélectionnez au moins 2 activités
        </span>
        <div class="bar-actions">
          <button class="ghost" @click="clearSelection">Effacer</button>
          <button class="primary" :disabled="!canCompare" @click="goCompare">
            Comparer
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style lang="scss" scoped>
.activities {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 1100px;
}

header h1 { margin-bottom: $space-1; }
.muted { color: $color-text-muted; margin: 0; }

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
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

  select,
  input[type='date'],
  input[type='search'],
  input[type='number'],
  input[type='text'] {
    background: $color-surface-alt;
    color: $color-text;
    border: 1px solid $color-border;
    border-radius: $radius-sm;
    padding: $space-2 $space-3;
    font: inherit;
    min-width: 160px;

    &:focus {
      outline: none;
      border-color: $color-primary;
    }
  }
}

.field.grow {
  flex: 1 1 200px;

  input { min-width: 0; width: 100%; }
}

.field.narrow {
  input { min-width: 0; width: 120px; }
}

.field.checkbox {
  label {
    display: flex;
    align-items: center;
    gap: $space-2;
    color: $color-text;
    text-transform: none;
    letter-spacing: 0;
    font-size: $fs-sm;
    cursor: pointer;
  }
}

.reset {
  margin-left: auto;
  padding: $space-2 $space-3;
  color: $color-text-muted;
  border-radius: $radius-sm;
  font-size: $fs-sm;

  &:hover:not(:disabled) {
    background: $color-surface-alt;
    color: $color-text;
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.feed {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  list-style: none;
  margin: 0;
  padding: 0;
}

.row {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  transition: border-color 120ms ease, background-color 120ms ease;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: stretch;

  &:hover {
    border-color: $color-primary;
  }

  &.is-selected {
    border-color: $color-primary;
    background: rgba(252, 82, 0, 0.06);
  }
}

.select-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 $space-2 0 $space-3;
  cursor: pointer;

  input[type='checkbox'] {
    width: 18px;
    height: 18px;
    accent-color: $color-primary;
    cursor: pointer;
  }
}

.row-link {
  display: grid;
  grid-template-columns: 140px 1fr auto;
  gap: $space-4;
  padding: $space-3 $space-4;
  align-items: center;
  color: $color-text;

  &:hover { color: $color-text; }
}

.row-left .date {
  font-weight: $fw-semibold;
  font-size: $fs-sm;
}
.row-left .sport {
  font-size: $fs-xs;
}

.row-mid {
  display: flex;
  align-items: center;
  gap: $space-2;
  min-width: 0;

  .name {
    font-weight: $fw-medium;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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

.row-metrics {
  display: flex;
  gap: $space-5;
}

.metric {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 64px;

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

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: $space-4;
  padding-top: $space-3;

  button {
    padding: $space-2 $space-4;
    background: $color-surface;
    border: 1px solid $color-border;
    border-radius: $radius-sm;
    color: $color-text;

    &:hover:not(:disabled) {
      border-color: $color-primary;
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }
}

@media (max-width: $bp-lg) {
  .row-link {
    grid-template-columns: 1fr;
    gap: $space-2;
  }
  .row-metrics {
    flex-wrap: wrap;
    gap: $space-3;
  }
  .metric { align-items: flex-start; }
}

.compare-bar {
  position: sticky;
  bottom: $space-4;
  margin-top: $space-4;
  display: flex;
  align-items: center;
  gap: $space-4;
  padding: $space-3 $space-4;
  background: $color-surface;
  border: 1px solid $color-primary;
  border-radius: $radius-md;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  z-index: 10;

  .count {
    font-weight: $fw-semibold;
    color: $color-text;
  }

  .hint { font-size: $fs-sm; }

  .bar-actions {
    margin-left: auto;
    display: flex;
    gap: $space-2;
  }

  button {
    padding: $space-2 $space-4;
    border-radius: $radius-sm;
    font-weight: $fw-semibold;
    border: 1px solid transparent;

    &.ghost {
      background: transparent;
      color: $color-text-muted;
      border-color: $color-border;

      &:hover { color: $color-text; border-color: $color-text-muted; }
    }

    &.primary {
      background: $color-primary;
      color: white;

      &:hover:not(:disabled) { filter: brightness(1.1); }
      &:disabled { opacity: 0.5; cursor: not-allowed; }
    }
  }
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 180ms ease, opacity 180ms ease;
}
.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(12px);
  opacity: 0;
}
</style>
