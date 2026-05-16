<script setup lang="ts">
import type { CalendarHeatmapDay } from '~~/shared/types/dashboard'

const props = defineProps<{
  days: CalendarHeatmapDay[]
}>()

interface Cell {
  date: string
  score: number
  activities: number
  level: number
  isFirstOfMonth: boolean
  month: number
}

const MONTH_LABELS = [
  'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
  'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc',
]
const DOW_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  )
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setUTCDate(x.getUTCDate() + n)
  return x
}

function levelOf(score: number): number {
  if (score === 0) return 0
  if (score < 50) return 1
  if (score < 150) return 2
  if (score < 300) return 3
  return 4
}

const grid = computed(() => {
  const dayMap = new Map<string, CalendarHeatmapDay>()
  for (const d of props.days) dayMap.set(d.date, d)

  const today = startOfUtcDay(new Date())
  // Start ~364 days back, snap forward to the next Monday
  const raw = addDays(today, -364)
  const dow = raw.getUTCDay()
  const offset = dow === 0 ? -6 : 1 - dow
  const gridStart = addDays(raw, offset)

  const cells: Cell[] = []
  let cur = new Date(gridStart)
  while (cur <= today) {
    const key = cur.toISOString().slice(0, 10)
    const data = dayMap.get(key)
    const score = data?.score ?? 0
    cells.push({
      date: key,
      score,
      activities: data?.activities ?? 0,
      level: levelOf(score),
      isFirstOfMonth: cur.getUTCDate() <= 7, // first week of the month
      month: cur.getUTCMonth(),
    })
    cur = addDays(cur, 1)
  }

  // Build month labels by column. Each column is a week.
  const weeks = Math.ceil(cells.length / 7)
  const monthLabels: Array<{ col: number; label: string }> = []
  let lastMonth = -1
  for (let col = 0; col < weeks; col++) {
    // Index of first day in this column (Monday)
    const firstCellIdx = col * 7
    const cell = cells[firstCellIdx]
    if (!cell) continue
    if (cell.month !== lastMonth && cell.isFirstOfMonth) {
      monthLabels.push({ col: col + 1, label: MONTH_LABELS[cell.month]! })
      lastMonth = cell.month
    }
  }

  return { cells, weeks, monthLabels }
})

function cellTitle(c: Cell): string {
  const formatted = formatDate(c.date)
  if (c.activities === 0) return `${formatted} — repos`
  const word = c.activities === 1 ? 'activité' : 'activités'
  return `${formatted} — ${c.activities} ${word}, score ${formatNumber(c.score)}`
}
</script>

<template>
  <div class="heatmap">
    <div class="hm-scroll">
      <div
        class="hm-months"
        :style="{ gridTemplateColumns: `auto repeat(${grid.weeks}, var(--hm-cell))` }"
      >
        <div />
        <div
          v-for="m in grid.monthLabels"
          :key="m.col + m.label"
          class="hm-month"
          :style="{ gridColumn: m.col + 1 }"
        >
          {{ m.label }}
        </div>
      </div>

      <div class="hm-body">
        <div class="hm-dow">
          <span v-for="(d, i) in DOW_LABELS" :key="i">{{ i % 2 === 1 ? d : '' }}</span>
        </div>

        <div
          class="hm-grid"
          :style="{ gridTemplateColumns: `repeat(${grid.weeks}, var(--hm-cell))` }"
        >
          <div
            v-for="cell in grid.cells"
            :key="cell.date"
            class="hm-cell"
            :class="`l${cell.level}`"
            :title="cellTitle(cell)"
          />
        </div>
      </div>
    </div>

    <div class="hm-legend">
      <span>Moins</span>
      <span class="hm-cell l0" />
      <span class="hm-cell l1" />
      <span class="hm-cell l2" />
      <span class="hm-cell l3" />
      <span class="hm-cell l4" />
      <span>Plus</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.heatmap {
  --hm-cell: 13px;

  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.hm-scroll {
  overflow-x: auto;
  padding-bottom: $space-2;
}

.hm-months {
  display: grid;
  grid-template-rows: auto;
  gap: 3px;
  margin-bottom: $space-1;
  margin-left: 24px; // align with grid (after DOW column)
  font-size: $fs-xs;
  color: $color-text-muted;
  min-width: max-content;
}

.hm-month {
  grid-row: 1;
  white-space: nowrap;
}

.hm-body {
  display: flex;
  gap: $space-1;
  align-items: flex-start;
  min-width: max-content;
}

.hm-dow {
  display: grid;
  grid-template-rows: repeat(7, var(--hm-cell));
  gap: 3px;
  font-size: $fs-xs;
  color: $color-text-muted;
  width: 20px;

  span {
    line-height: var(--hm-cell);
    height: var(--hm-cell);
    font-size: 10px;
  }
}

.hm-grid {
  display: grid;
  grid-template-rows: repeat(7, var(--hm-cell));
  grid-auto-flow: column;
  grid-auto-columns: var(--hm-cell);
  gap: 3px;
}

.hm-cell {
  width: var(--hm-cell);
  height: var(--hm-cell);
  border-radius: 2px;
  background: $color-surface-alt;
  border: 1px solid rgba(255, 255, 255, 0.03);

  &.l1 { background: rgba(252, 82, 0, 0.25); }
  &.l2 { background: rgba(252, 82, 0, 0.5); }
  &.l3 { background: rgba(252, 82, 0, 0.75); }
  &.l4 { background: rgba(252, 82, 0, 1); }
}

.hm-legend {
  display: flex;
  align-items: center;
  gap: $space-1;
  font-size: $fs-xs;
  color: $color-text-muted;
  margin-left: auto;
}
</style>
