<script setup lang="ts">
import type { ActivitiesListResponse } from '~~/shared/types/activities'

useHead({ title: 'Activités' })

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
    <header class="page-header">
      <div class="title">
        <h1>Activités</h1>
        <span v-if="data" class="total muted">{{ data.total }} résultats</span>
      </div>
      <nav v-if="data && totalPages > 1" class="pagination">
        <button :disabled="page <= 1" @click="prevPage">←</button>
        <span class="muted">{{ page }} / {{ totalPages }}</span>
        <button :disabled="page >= totalPages" @click="nextPage">→</button>
      </nav>
    </header>

    <section class="filters card">
      <input
        v-model.trim="q"
        type="search"
        class="f-search"
        placeholder="Rechercher par nom…"
      />
      <select v-model="sportType" class="f-control">
        <option value="">Tous les sports</option>
        <option v-for="s in data?.sportTypes ?? []" :key="s" :value="s">
          {{ formatSportType(s) }}
        </option>
      </select>
      <input v-model="from" type="date" class="f-control" title="Du" />
      <input v-model="to" type="date" class="f-control" title="Au" />
      <div class="f-range">
        <input
          v-model="minDistance"
          type="number"
          min="0"
          step="0.1"
          inputmode="decimal"
          placeholder="min"
        />
        <span class="muted">–</span>
        <input
          v-model="maxDistance"
          type="number"
          min="0"
          step="0.1"
          inputmode="decimal"
          placeholder="max km"
        />
      </div>
      <label class="f-checkbox">
        <input v-model="prOnly" type="checkbox" />
        Avec PR
      </label>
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

    <div v-else-if="data" class="table card">
      <div class="t-head t-row">
        <div class="c-select"></div>
        <div>Date</div>
        <div>Sport</div>
        <div>Nom</div>
        <div class="c-spacer"></div>
        <div class="num">Distance</div>
        <div class="num">Durée</div>
        <div class="num">D+</div>
        <div class="num">Allure</div>
        <div class="num">FC moy.</div>
        <div class="num">Score</div>
      </div>

      <ul class="t-body">
        <li
          v-for="item in data.items"
          :key="item.id"
          class="t-row data-row"
          :class="{ 'is-selected': isSelected(item.id) }"
        >
          <label class="c-select" :title="isSelected(item.id) ? 'Retirer de la comparaison' : 'Sélectionner pour comparer'">
            <input
              type="checkbox"
              :checked="isSelected(item.id)"
              @change="toggleSelected(item.id)"
            />
          </label>
          <NuxtLink :to="`/activities/${item.id}`" class="row-link">
            <span class="date">{{ formatDate(item.startDate) }}</span>
            <span class="sport" :title="formatSportType(item.sportType) ?? ''">
              <span class="sport-icon" aria-hidden="true">{{ sportIcon(item.sportType) }}</span>
              <span class="sport-label muted">{{ formatSportType(item.sportType) }}</span>
            </span>
            <span class="name">
              {{ item.name || 'Sans nom' }}
              <span v-if="item.hasPr" class="badge">PR</span>
            </span>
            <span class="c-spacer"></span>
            <span class="num">{{ formatDistance(item.distance) }}</span>
            <span class="num">{{ formatDuration(item.movingTime) }}</span>
            <span class="num">{{ formatElevation(item.totalElevationGain) }}</span>
            <span class="num">{{ formatPace(item.averageSpeed, item.sportType) }}</span>
            <span class="num">{{ formatHeartRate(item.averageHeartrate) }}</span>
            <span class="num">{{ formatScore(item.score) }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>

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
  gap: $space-4;
}

.muted { color: $color-text-muted; margin: 0; }

.page-header {
  display: flex;
  align-items: baseline;
  gap: $space-4;

  .title { display: flex; align-items: baseline; gap: $space-3; }
  h1 { margin: 0; font-size: $fs-2xl; }
  .total { font-size: $fs-sm; }

  .pagination { margin-left: auto; }
}

// Compact filter bar — inputs sit inline, placeholders replace explicit labels
// since this row gets dense on wide screens.
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
  padding: $space-3 $space-4;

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
    font-size: $fs-sm;

    &:focus { outline: none; border-color: $color-primary; }
  }

  .f-search { flex: 1 1 220px; min-width: 180px; max-width: 320px; }
  .f-control { min-width: 140px; }

  .f-range {
    display: flex;
    align-items: center;
    gap: $space-2;

    input { width: 80px; }
  }

  .f-checkbox {
    display: flex;
    align-items: center;
    gap: $space-2;
    font-size: $fs-sm;
    color: $color-text;
    cursor: pointer;

    input[type='checkbox'] {
      width: 16px;
      height: 16px;
      accent-color: $color-primary;
      cursor: pointer;
    }
  }

  .reset {
    margin-left: auto;
    padding: $space-2 $space-3;
    color: $color-text-muted;
    border-radius: $radius-sm;
    font-size: $fs-sm;
    border: 1px solid transparent;

    &:hover:not(:disabled) {
      background: $color-surface-alt;
      color: $color-text;
    }
    &:disabled { opacity: 0.4; cursor: not-allowed; }
  }
}

.pagination {
  display: flex;
  align-items: center;
  gap: $space-2;
  font-variant-numeric: tabular-nums;

  button {
    padding: $space-1 $space-3;
    background: $color-surface;
    border: 1px solid $color-border;
    border-radius: $radius-sm;
    color: $color-text;
    font-size: $fs-sm;

    &:hover:not(:disabled) { border-color: $color-primary; }
    &:disabled { opacity: 0.4; cursor: not-allowed; }
  }
}

// Table-like rows — every column lines up vertically across rows, so scanning
// "where's my fastest km this month" works just by reading down a column.
.table {
  padding: 0;
  overflow: hidden;
}

.t-row {
  display: grid;
  grid-template-columns:
    40px           // checkbox
    104px          // date
    140px          // sport (icon + label)
    minmax(200px, 480px) // name (capped so it doesn't dominate on wide screens)
    minmax(0, 1fr) // spacer — absorbs leftover width so metrics stay right-aligned
    96px           // distance
    96px           // durée
    72px           // D+
    104px          // allure
    88px           // FC moy.
    88px;          // score
  align-items: center;
  gap: $space-3;
  // Right padding budgets for the vertical scrollbar (~15-17px) + visual air —
  // without this, score values hug the card edge on viewports where the
  // scrollbar eats into the gutter.
  padding: $space-2 $space-6 $space-2 $space-4;
  font-variant-numeric: tabular-nums;
}

.c-spacer { min-width: 0; } // empty cell, just consumes grid space

.t-head {
  font-size: $fs-xs;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: $color-text-muted;
  font-weight: $fw-semibold;
  border-bottom: 1px solid $color-border;
}

.t-body {
  list-style: none;
  margin: 0;
  padding: 0;
}

.data-row {
  padding: 0; // padding lives on .row-link so the whole row is clickable
  border-bottom: 1px solid $color-border;
  transition: background-color 120ms ease;

  &:last-child { border-bottom: none; }
  &:hover { background: $color-surface-alt; }
  &.is-selected { background: rgba(252, 82, 0, 0.08); }
}

.c-select {
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding-left: $space-4;

  input[type='checkbox'] {
    width: 16px;
    height: 16px;
    accent-color: $color-primary;
    cursor: pointer;
  }
}

.row-link {
  display: contents; // inherit the grid columns of .data-row
  color: $color-text;

  &:hover { color: $color-text; }
}

// Re-create per-cell vertical padding here so the link's hitbox covers the row
// height. (display: contents makes the link itself zero-height.)
.row-link > * {
  padding: $space-3 0;
  font-size: $fs-sm;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-link .date { font-weight: $fw-semibold; }

.row-link .sport {
  display: flex;
  align-items: center;
  gap: $space-2;
  min-width: 0;

  .sport-icon {
    font-size: $fs-lg;
    line-height: 1;
    flex-shrink: 0;
  }
  .sport-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.row-link .name {
  display: flex;
  align-items: center;
  gap: $space-2;
  font-weight: $fw-medium;
  min-width: 0;
}

.num { text-align: right; }

.badge {
  background: $color-primary;
  color: white;
  font-size: $fs-xs;
  font-weight: $fw-bold;
  padding: 1px $space-2;
  border-radius: $radius-pill;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

// Column index reminder for media queries below:
// 1=☐ 2=Date 3=Sport 4=Nom 5=spacer 6=Distance 7=Durée 8=D+ 9=Allure 10=FC 11=Score

// Below 1280px : hide D+, FC moy., Score (least critical for scanning).
@media (max-width: ($bp-xl - 1px)) {
  .t-row {
    grid-template-columns:
      40px
      96px
      128px
      minmax(180px, 420px)
      minmax(0, 1fr)
      88px
      88px
      96px;
  }
  .t-head > :nth-child(8),
  .t-head > :nth-child(10),
  .t-head > :nth-child(11),
  .row-link > :nth-child(8),
  .row-link > :nth-child(10),
  .row-link > :nth-child(11) {
    display: none;
  }
}

// Below 1024px : drop the sport label too (icon kept in the row via .sport).
@media (max-width: ($bp-lg - 1px)) {
  .t-row {
    grid-template-columns:
      40px
      88px
      40px
      minmax(160px, 1fr)
      80px
      80px;
  }
  .t-head > :nth-child(3) { display: none; }
  .row-link .sport-label { display: none; }
  .t-head > :nth-child(9),
  .row-link > :nth-child(9) { display: none; }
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
