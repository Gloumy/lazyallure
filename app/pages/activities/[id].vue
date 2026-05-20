<script setup lang="ts">
import type {
  ActivityDetailResponse,
  SimilarActivitiesResponse,
} from '~~/shared/types/activities'
import type { ActivityStreamsResponse } from '~~/shared/types/streams'

const route = useRoute()
const id = computed(() => route.params.id as string)

const { data: activity, error } = await useFetch<ActivityDetailResponse>(
  () => `/api/activities/${id.value}`,
)

useHead({
  title: () => activity.value?.name || 'Activité',
})

const { data: streams, status: streamsStatus } = useFetch<ActivityStreamsResponse>(
  () => `/api/activities/${id.value}/streams`,
  { lazy: true },
)

const { data: similar, status: similarStatus } = useFetch<SimilarActivitiesResponse>(
  () => `/api/activities/${id.value}/similar`,
  { lazy: true },
)

const similarLoading = computed(() => similarStatus.value === 'pending')
const similarCount = computed(() => similar.value?.items.length ?? 0)
const hasSimilar = computed(() => similarCount.value > 0)
const showSimilar = ref(false)

// Multi-select among suggestions. Current activity is always included in the
// comparison, so the count shown is selectedSimilar.size + 1.
const selectedSimilar = ref<Set<number>>(new Set())
function toggleSimilar(id: number) {
  const next = new Set(selectedSimilar.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedSimilar.value = next
}
function isSimilarSelected(id: number) {
  return selectedSimilar.value.has(id)
}
const compareSelectionQuery = computed(() => {
  if (!activity.value || selectedSimilar.value.size === 0) return null
  return `${activity.value.id},${Array.from(selectedSimilar.value).join(',')}`
})

const hasMap = computed(() => Boolean(activity.value?.mapPolyline))
const hasBestEfforts = computed(() => (activity.value?.bestEfforts?.length ?? 0) > 0)
const hasSegmentEfforts = computed(() => (activity.value?.segmentEfforts?.length ?? 0) > 0)
const hasSplits = computed(() => (activity.value?.splits?.length ?? 0) > 0)

const hasStreamData = computed(() => {
  const s = streams.value
  if (!s) return false
  return Boolean(
    (s.distance && s.distance.length > 0) &&
      (s.velocitySmooth?.length || s.heartrate?.length || s.altitude?.length),
  )
})
const streamsLoading = computed(() => streamsStatus.value === 'pending')

function deltaValue(current: number | null, pr: number | null): number | null {
  if (current == null || pr == null) return null
  return current - pr
}

function deltaTone(current: number | null, pr: number | null): string {
  const d = deltaValue(current, pr)
  if (d == null) return ''
  if (d === 0) return 'is-pr'
  return d > 0 ? 'slower' : 'faster'
}

// Collapse long lists by default — a half-marathon can have 10+ best efforts
// and 20+ segments, which crowds the side column.
const PREVIEW_LIMIT = 5
const showAllBestEfforts = ref(false)
const showAllSegments = ref(false)
const visibleBestEfforts = computed(() => {
  const list = activity.value?.bestEfforts ?? []
  return showAllBestEfforts.value ? list : list.slice(0, PREVIEW_LIMIT)
})
const visibleSegmentEfforts = computed(() => {
  const list = activity.value?.segmentEfforts ?? []
  return showAllSegments.value ? list : list.slice(0, PREVIEW_LIMIT)
})
const bestEffortsOverflow = computed(
  () => (activity.value?.bestEfforts?.length ?? 0) - PREVIEW_LIMIT,
)
const segmentsOverflow = computed(
  () => (activity.value?.segmentEfforts?.length ?? 0) - PREVIEW_LIMIT,
)
</script>

<template>
  <div v-if="error" class="card">
    <p class="muted">Activité introuvable.</p>
    <NuxtLink to="/activities">← Retour à la liste</NuxtLink>
  </div>

  <div v-else-if="activity" class="detail">
    <header class="detail-header">
      <NuxtLink to="/activities" class="back">← Activités</NuxtLink>
      <h1>{{ activity.name || 'Sans nom' }}</h1>
      <div class="meta muted">
        <span>{{ formatDateTime(activity.startDate) }}</span>
        <span>·</span>
        <span>{{ formatSportType(activity.sportType) }}</span>
        <span v-if="activity.private" class="tag">privée</span>
        <span v-if="activity.trainer" class="tag">home trainer</span>
        <span v-if="activity.commute" class="tag">trajet</span>
      </div>
    </header>

    <div class="main-grid">
      <div class="primary">
        <section v-if="hasMap && activity.mapPolyline" class="card map-card">
          <ActivityMap :polyline="activity.mapPolyline" />
        </section>

        <section v-if="hasSplits || hasStreamData" class="card">
          <div class="profile-header">
            <h2>Profil</h2>
            <span v-if="hasStreamData" class="resolution-badge hi">haute résolution</span>
            <span v-else-if="streamsLoading" class="resolution-badge loading">chargement…</span>
            <span v-else-if="hasSplits" class="resolution-badge low">par km</span>
          </div>
          <ActivityStreamsCharts
            v-if="hasStreamData && streams"
            :streams="streams"
            :sport-type="activity.sportType"
          />
          <ActivitySplitsCharts
            v-else-if="hasSplits"
            :splits="activity.splits"
            :sport-type="activity.sportType"
          />
        </section>

        <section v-if="hasSimilar && similar" class="card suggestions" :class="{ 'is-open': showSimilar }">
          <button type="button" class="suggestions-header" :aria-expanded="showSimilar" @click="showSimilar = !showSimilar">
            <span class="chevron" :class="{ 'is-open': showSimilar }">›</span>
            <h2>Activités similaires</h2>
            <span class="count-badge">{{ similarCount }}</span>
            <span class="muted match-mode">
              {{ similar.matchType === 'segments' ? 'segments partagés' : 'même point de départ' }}
            </span>
          </button>
          <template v-if="showSimilar">
            <ul class="sug-list">
              <li
                v-for="s in similar.items"
                :key="s.id"
                class="sug-row"
                :class="{ 'is-selected': isSimilarSelected(s.id) }"
              >
                <label class="sug-select" :title="isSimilarSelected(s.id) ? 'Retirer de la comparaison' : 'Ajouter à la comparaison'">
                  <input
                    type="checkbox"
                    :checked="isSimilarSelected(s.id)"
                    @change="toggleSimilar(s.id)"
                  />
                </label>
                <NuxtLink :to="`/activities/${s.id}`" class="sug-link">
                  <div class="sug-left">
                    <div class="date">{{ formatDate(s.startDate) }}</div>
                    <div
                      class="sim-badge"
                      :title="similar.matchType === 'segments' && s.sharedSegments ? `${s.sharedSegments} segments en commun` : 'similarité estimée'"
                    >
                      {{ Math.round(s.similarity * 100) }} %
                    </div>
                  </div>
                  <div class="sug-mid">
                    <div class="name">{{ s.name || 'Sans nom' }}</div>
                    <div class="metrics muted">
                      <span>{{ formatDistance(s.distance) }}</span>
                      <span>·</span>
                      <span>{{ formatDuration(s.movingTime) }}</span>
                      <span>·</span>
                      <span>{{ formatElevation(s.totalElevationGain) }} D+</span>
                      <span>·</span>
                      <span>{{ formatPace(s.averageSpeed, s.sportType) }}</span>
                      <template v-if="s.averageHeartrate != null">
                        <span>·</span>
                        <span>{{ formatHeartRate(s.averageHeartrate) }}</span>
                      </template>
                    </div>
                  </div>
                </NuxtLink>
                <NuxtLink
                  :to="{ path: '/activities/compare', query: { ids: `${activity.id},${s.id}` } }"
                  class="sug-compare"
                >
                  Comparer
                </NuxtLink>
              </li>
            </ul>

            <footer v-if="compareSelectionQuery" class="sug-footer">
              <span class="muted">
                {{ selectedSimilar.size + 1 }} activités sélectionnées (celle-ci + {{ selectedSimilar.size }})
              </span>
              <NuxtLink
                :to="{ path: '/activities/compare', query: { ids: compareSelectionQuery } }"
                class="sug-compare-multi"
              >
                Comparer la sélection
              </NuxtLink>
            </footer>
          </template>
        </section>
        <section v-else-if="similarLoading" class="card muted-card">
          <p class="muted">Recherche d'activités similaires…</p>
        </section>
      </div>

      <aside class="secondary">
        <section class="card stats-card">
          <div class="stats">
            <div class="stat">
              <div class="s-value">{{ formatDistance(activity.distance) }}</div>
              <div class="s-label">Distance</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatDuration(activity.movingTime) }}</div>
              <div class="s-label">Durée</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatElevation(activity.totalElevationGain) }}</div>
              <div class="s-label">D+</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatPace(activity.averageSpeed, activity.sportType) }}</div>
              <div class="s-label">Allure moy.</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatHeartRate(activity.averageHeartrate) }}</div>
              <div class="s-label">FC moy.</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatHeartRate(activity.maxHeartrate) }}</div>
              <div class="s-label">FC max</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatScore(activity.score) }}</div>
              <div class="s-label">Score</div>
            </div>
            <div class="stat">
              <div class="s-value">{{ formatScore(activity.sufferScore) }}</div>
              <div class="s-label">Suffer Score</div>
            </div>
          </div>
        </section>

        <section v-if="hasBestEfforts" class="card">
          <h2>Meilleurs efforts</h2>
          <table class="efforts-table">
            <thead>
              <tr>
                <th>Distance</th>
                <th>Temps</th>
                <th>PR</th>
                <th>Δ</th>
                <th>Rang</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="be in visibleBestEfforts" :key="be.id">
                <td>{{ be.name }}</td>
                <td class="time">{{ formatDuration(be.elapsedTime) }}</td>
                <td class="pr-time">{{ formatDuration(be.prTime) }}</td>
                <td class="delta" :class="deltaTone(be.elapsedTime, be.prTime)">
                  {{ formatTimeDelta(deltaValue(be.elapsedTime, be.prTime)) }}
                </td>
                <td>
                  <span v-if="be.prRank" class="badge" :class="`rank-${be.prRank}`">
                    {{ be.prRank === 1 ? 'PR' : `Top ${be.prRank}` }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          <button
            v-if="bestEffortsOverflow > 0"
            type="button"
            class="show-more"
            @click="showAllBestEfforts = !showAllBestEfforts"
          >
            {{ showAllBestEfforts ? 'Voir moins' : `Voir ${bestEffortsOverflow} de plus` }}
          </button>
        </section>

        <section v-if="hasSegmentEfforts" class="card">
          <h2>Segments</h2>
          <table class="segments-table">
            <thead>
              <tr>
                <th>Segment</th>
                <th>Distance</th>
                <th>Temps</th>
                <th>PR</th>
                <th>Δ</th>
                <th>Rang</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="se in visibleSegmentEfforts" :key="se.id">
                <td class="seg-name">
                  <NuxtLink :to="`/segments/${se.segmentId}`">{{ se.name }}</NuxtLink>
                </td>
                <td>{{ formatDistance(se.distance) }}</td>
                <td class="time">{{ formatDuration(se.elapsedTime) }}</td>
                <td class="pr-time">{{ formatDuration(se.prTime) }}</td>
                <td class="delta" :class="deltaTone(se.elapsedTime, se.prTime)">
                  {{ formatTimeDelta(deltaValue(se.elapsedTime, se.prTime)) }}
                </td>
                <td>
                  <span v-if="se.prRank" class="badge" :class="`rank-${se.prRank}`">
                    {{ se.prRank === 1 ? 'PR' : `Top ${se.prRank}` }}
                  </span>
                  <span v-else-if="se.komRank" class="badge kom">KOM {{ se.komRank }}</span>
                </td>
              </tr>
            </tbody>
          </table>
          <button
            v-if="segmentsOverflow > 0"
            type="button"
            class="show-more"
            @click="showAllSegments = !showAllSegments"
          >
            {{ showAllSegments ? 'Voir moins' : `Voir ${segmentsOverflow} de plus` }}
          </button>
        </section>

        <section v-if="hasSplits" class="card">
          <h2>Splits</h2>
          <table>
            <thead>
              <tr>
                <th>Km</th>
                <th>Temps</th>
                <th>Allure</th>
                <th>D+</th>
                <th>FC moy.</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="sp in activity.splits" :key="sp.split ?? 0">
                <td>{{ sp.split }}</td>
                <td>{{ formatDuration(sp.movingTime) }}</td>
                <td>{{ formatPace(sp.averageSpeed, activity.sportType) }}</td>
                <td>{{ formatElevation(sp.elevationDifference) }}</td>
                <td>{{ formatHeartRate(sp.averageHeartrate) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </aside>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.back {
  display: inline-block;
  margin-bottom: $space-2;
  color: $color-text-muted;
  font-size: $fs-sm;

  &:hover { color: $color-text; }
}

.detail-header h1 {
  margin: 0 0 $space-2;
  font-size: $fs-2xl;
}

.meta {
  display: flex;
  align-items: center;
  gap: $space-2;
  font-size: $fs-sm;
}

.main-grid {
  display: grid;
  gap: $space-4;
  grid-template-columns: minmax(0, 1fr);

  @media (min-width: $bp-xl) {
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    align-items: start;
  }
}

.primary,
.secondary {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  min-width: 0;
}

.map-card {
  padding: 0;
  overflow: hidden;

  // ActivityMap renders a 420px box by default — boost it when it owns a tall
  // grid column.
  :deep(.map) {
    height: 480px;
    border-radius: 0;
  }
}

.tag {
  background: $color-surface-alt;
  color: $color-text-muted;
  font-size: $fs-xs;
  padding: 2px $space-2;
  border-radius: $radius-pill;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.muted { color: $color-text-muted; margin: 0; }

.stats-card { padding: 0; }

.stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  // Slim 1px hairlines between cells, drawn via the background trick: the
  // grid bg shows through the gap.
  background: $color-border;
  gap: 1px;
  border-radius: $radius-lg;
  overflow: hidden;

  @media (min-width: $bp-sm) and (max-width: ($bp-xl - 1px)) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.stat {
  background: $color-surface;
  padding: $space-3 $space-4;
  display: flex;
  flex-direction: column;
  gap: 2px;

  .s-value {
    font-size: $fs-xl;
    font-weight: $fw-semibold;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
  }
  .s-label {
    font-size: $fs-xs;
    color: $color-text-muted;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
}

.card h2 {
  margin-bottom: $space-3;
}

.show-more {
  margin-top: $space-3;
  padding: $space-2 $space-3;
  width: 100%;
  background: transparent;
  border: 1px dashed $color-border;
  border-radius: $radius-sm;
  color: $color-text-muted;
  font-size: $fs-sm;
  font-weight: $fw-medium;

  &:hover {
    border-style: solid;
    border-color: $color-primary;
    color: $color-text;
  }
}

table {
  width: 100%;
  // Fixed layout so explicit column widths are respected — without this, long
  // segment names push the numeric columns and the rank badge spills outside
  // the card (and gets clipped by .content's overflow-x: hidden).
  table-layout: fixed;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;

  th, td {
    text-align: left;
    padding: $space-2 $space-3;
    border-bottom: 1px solid $color-border;
    font-size: $fs-sm;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
}

// 6-column segments table: name flexes, numeric/badge columns are sized to
// fit their longest realistic values without truncating.
//   "5,72 km" (Distance) → ≈ 88px with padding
//   "42'57\"" (Temps/PR) → ≈ 84px with padding
//   "+3'17\"" (Δ)        → ≈ 76px with padding
//   "Top 3" badge (Rang) → ≈ 80px with padding
.segments-table {
  th:nth-child(2), td:nth-child(2) { width: 88px; } // Distance
  th:nth-child(3), td:nth-child(3) { width: 84px; } // Temps
  th:nth-child(4), td:nth-child(4) { width: 84px; } // PR
  th:nth-child(5), td:nth-child(5) { width: 76px; } // Δ
  th:nth-child(6), td:nth-child(6) { width: 80px; } // Rang
}

// 5-column best-efforts table. Distance name (col 1) flexes for "5k" / "Demi
// Marathon" / etc. Same numeric widths as segments.
.efforts-table {
  th:nth-child(2), td:nth-child(2) { width: 84px; } // Temps
  th:nth-child(3), td:nth-child(3) { width: 84px; } // PR
  th:nth-child(4), td:nth-child(4) { width: 76px; } // Δ
  th:nth-child(5), td:nth-child(5) { width: 80px; } // Rang
}

.seg-name a {
  color: $color-text;
  &:hover { color: $color-primary; }
}

table .time {
  font-weight: $fw-semibold;
}

table .pr-time {
  color: $color-primary;
  font-weight: $fw-semibold;
}

table .delta {
  font-variant-numeric: tabular-nums;
  font-weight: $fw-semibold;

  &.is-pr { color: $color-primary; }
  &.slower { color: $color-danger; }
  &.faster { color: $color-accent; }
}

.badge {
  display: inline-block;
  background: $color-surface-alt;
  color: $color-text;
  font-size: $fs-xs;
  font-weight: $fw-bold;
  padding: 2px $space-2;
  border-radius: $radius-pill;

  &.rank-1 { background: $color-primary; color: white; }
  &.rank-2, &.rank-3 { background: $color-accent; color: #0a0a0a; }
  &.kom { background: $color-warn; color: #0a0a0a; }
}

.map-fallback {
  height: 420px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $color-surface-alt;
  border-radius: $radius-md;
}

.profile-header {
  display: flex;
  align-items: center;
  gap: $space-3;
  margin-bottom: $space-3;

  h2 { margin: 0; }
}

.resolution-badge {
  font-size: $fs-xs;
  font-weight: $fw-semibold;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 2px $space-2;
  border-radius: $radius-pill;

  &.hi { background: $color-accent; color: #0a0a0a; }
  &.low { background: $color-surface-alt; color: $color-text-muted; }
  &.loading { background: $color-surface-alt; color: $color-warn; }
}

.suggestions { padding: 0; }

.suggestions-header {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-3 $space-4;
  width: 100%;
  background: transparent;
  border: none;
  color: $color-text;
  cursor: pointer;
  text-align: left;

  &:hover { background: $color-surface-alt; }

  h2 {
    margin: 0;
    font-size: $fs-lg;
  }

  .match-mode {
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin-left: auto;
  }
}

.count-badge {
  font-size: $fs-xs;
  font-weight: $fw-bold;
  letter-spacing: 0.04em;
  padding: 2px $space-2;
  border-radius: $radius-pill;
  background: $color-primary;
  color: white;
  min-width: 22px;
  text-align: center;
}

.chevron {
  display: inline-block;
  font-size: $fs-lg;
  line-height: 1;
  color: $color-text-muted;
  transition: transform 150ms ease;

  &.is-open { transform: rotate(90deg); }
}

.suggestions.is-open .suggestions-header { border-bottom: 1px solid $color-border; }

.sug-list {
  list-style: none;
  margin: 0;
  padding: $space-3 $space-4;
  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.sug-row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  background: $color-surface-alt;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  transition: border-color 120ms ease, background-color 120ms ease;

  &:hover { border-color: $color-primary; }

  &.is-selected {
    border-color: $color-primary;
    background: rgba(252, 82, 0, 0.08);
  }
}

.sug-select {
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

.sug-footer {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-3 $space-4;
  border-top: 1px solid $color-border;

  .muted { margin-right: auto; font-size: $fs-sm; }
}

.sug-compare-multi {
  padding: $space-2 $space-4;
  background: $color-primary;
  color: white;
  border-radius: $radius-sm;
  font-size: $fs-sm;
  font-weight: $fw-semibold;

  &:hover { color: white; filter: brightness(1.1); }
}

.sug-link {
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: $space-4;
  padding: $space-3 $space-4;
  color: $color-text;
  min-width: 0;

  &:hover { color: $color-text; }
}

.sug-left {
  display: flex;
  flex-direction: column;
  gap: $space-1;

  .date {
    font-weight: $fw-semibold;
    font-size: $fs-sm;
  }
}

.sim-badge {
  font-size: $fs-xs;
  font-weight: $fw-bold;
  letter-spacing: 0.04em;
  padding: 2px $space-2;
  border-radius: $radius-pill;
  background: $color-primary;
  color: white;
  width: fit-content;
}

.sug-mid {
  min-width: 0;

  .name {
    font-weight: $fw-medium;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin-bottom: $space-1;
  }

  .metrics {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
    font-size: $fs-sm;
    font-variant-numeric: tabular-nums;
  }
}

.sug-compare {
  margin: 0 $space-3;
  padding: $space-2 $space-3;
  background: transparent;
  border: 1px solid $color-border;
  color: $color-text-muted;
  border-radius: $radius-sm;
  font-size: $fs-sm;
  font-weight: $fw-semibold;
  white-space: nowrap;

  &:hover {
    background: $color-primary;
    color: white;
    border-color: $color-primary;
  }
}

@media (max-width: $bp-lg) {
  .sug-link {
    grid-template-columns: 1fr;
    gap: $space-2;
  }
  .sug-left { flex-direction: row; align-items: center; }
}
</style>
