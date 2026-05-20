<script setup lang="ts">
import type { RecordsListResponse } from '~~/shared/types/records'

useHead({ title: 'Records' })

const { data, pending } = await useFetch<RecordsListResponse>('/api/records')
</script>

<template>
  <div class="records">
    <header>
      <h1>Records</h1>
      <p v-if="data" class="muted">{{ data.items.length }} distances benchmarks</p>
    </header>

    <p v-if="pending && !data" class="muted">Chargement…</p>

    <p v-else-if="data && data.items.length === 0" class="card muted">
      Aucun record encore — lance le backfill ou attends qu'une activité avec des best_efforts soit synchronisée.
    </p>

    <ul v-else-if="data" class="grid">
      <li v-for="item in data.items" :key="item.slug">
        <NuxtLink :to="`/records/${item.slug}`" class="card record">
          <div class="name">{{ item.name }}</div>
          <div class="time">{{ formatDuration(item.bestTime) }}</div>
          <div class="meta muted">
            <span>{{ formatDate(item.bestDate) }}</span>
            <span>·</span>
            <span>{{ formatSportType(item.sportType) }}</span>
          </div>
          <div class="attempts muted">
            {{ item.attempts }} tentative{{ item.attempts > 1 ? 's' : '' }}
          </div>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.records {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 1100px;
}

header h1 { margin-bottom: $space-1; }
.muted { color: $color-text-muted; margin: 0; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: $space-3;
  list-style: none;
  margin: 0;
  padding: 0;
}

.record {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  padding: $space-4;
  text-decoration: none;
  color: $color-text;
  transition: border-color 120ms ease, transform 120ms ease;

  &:hover {
    border-color: $color-primary;
    color: $color-text;
  }
}

.name {
  font-size: $fs-sm;
  font-weight: $fw-semibold;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: $color-text-muted;
}

.time {
  font-size: $fs-3xl;
  font-weight: $fw-bold;
  font-variant-numeric: tabular-nums;
  color: $color-primary;
  letter-spacing: -0.02em;
}

.meta {
  display: flex;
  gap: $space-2;
  font-size: $fs-sm;
  margin-top: $space-2;
}

.attempts {
  font-size: $fs-xs;
  margin-top: auto;
  padding-top: $space-2;
}
</style>
