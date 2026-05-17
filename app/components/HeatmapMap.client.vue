<script setup lang="ts">
import L from 'leaflet'
import type { HeatmapItem } from '~~/shared/types/heatmap'

const props = defineProps<{
  items: HeatmapItem[]
}>()

const mapEl = ref<HTMLDivElement>()
let map: L.Map | null = null
let polylineGroup: L.FeatureGroup | null = null
let resizeObserver: ResizeObserver | null = null

const BASE_STYLE = {
  color: '#fc5200',
  weight: 1.5,
  opacity: 0.22,
  lineJoin: 'round' as const,
  lineCap: 'round' as const,
  smoothFactor: 2,
}

const HOVER_STYLE = {
  color: '#ffaa33',
  weight: 3,
  opacity: 0.95,
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildPopupHtml(item: HeatmapItem): string {
  const name = escapeHtml(item.name ?? 'Sans nom')
  const date = escapeHtml(formatDate(item.startDate))
  const sport = escapeHtml(formatSportType(item.sportType))
  const dist = escapeHtml(formatDistance(item.distance))
  const dur = escapeHtml(formatDuration(item.movingTime))
  return `
    <div class="hm-popup">
      <div class="hm-popup-name">${name}</div>
      <div class="hm-popup-meta">${date} · ${sport}</div>
      <div class="hm-popup-stats">
        <span>${dist}</span>
        <span class="hm-popup-sep">·</span>
        <span>${dur}</span>
      </div>
      <a href="/activities/${item.id}" class="hm-popup-link">Voir l'activité →</a>
    </div>
  `
}

function renderPolylines() {
  if (!map) return
  if (polylineGroup) {
    polylineGroup.remove()
    polylineGroup = null
  }
  const group = L.featureGroup().addTo(map)
  polylineGroup = group

  for (const item of props.items) {
    const points = decodePolyline(item.polyline)
    if (points.length < 2) continue

    const polyline = L.polyline(points, BASE_STYLE)
    polyline.bindPopup(buildPopupHtml(item), {
      className: 'hm-leaflet-popup',
      maxWidth: 280,
    })
    polyline.on('mouseover', () => polyline.setStyle(HOVER_STYLE))
    polyline.on('mouseout', () => polyline.setStyle(BASE_STYLE))
    polyline.addTo(group)
  }

  const bounds = group.getBounds()
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [20, 20] })
  } else {
    map.setView([46.5, 2.5], 6)
  }
}

function initMap() {
  if (map || !mapEl.value) return
  if (mapEl.value.clientWidth === 0 || mapEl.value.clientHeight === 0) return

  map = L.map(mapEl.value, {
    zoomControl: true,
    scrollWheelZoom: true,
    attributionControl: true,
  })

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
  }).addTo(map)

  map.setView([46.5, 2.5], 6)
  renderPolylines()
}

onMounted(() => {
  if (!mapEl.value) return

  // Try to init immediately — works on SPA navigation when the layout is already settled.
  initMap()

  // On full page reload the container can be 0×0 at mount time (layout not
  // yet finalized). Observe size changes and (re)init or invalidate as needed.
  resizeObserver = new ResizeObserver(() => {
    if (!map) {
      initMap()
    } else {
      map.invalidateSize()
    }
  })
  resizeObserver.observe(mapEl.value)
})

watch(() => props.items, () => {
  if (map) renderPolylines()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  map?.remove()
  map = null
  polylineGroup = null
})
</script>

<template>
  <div ref="mapEl" class="heatmap-map" />
</template>

<style lang="scss" scoped>
.heatmap-map {
  width: 100%;
  height: 70vh;
  min-height: 500px;
  border-radius: $radius-md;
  overflow: hidden;
  background: $color-surface-alt;
}

:deep(.leaflet-control-attribution) {
  background: rgba(15, 17, 21, 0.7) !important;
  color: $color-text-muted !important;
  a { color: $color-text-muted !important; }
}

:deep(.leaflet-bar) {
  border: 1px solid $color-border !important;
  background: $color-surface !important;
}

:deep(.leaflet-bar a) {
  background: $color-surface !important;
  color: $color-text !important;
  border-bottom-color: $color-border !important;
  &:hover { background: $color-surface-alt !important; }
}

:deep(.hm-leaflet-popup .leaflet-popup-content-wrapper) {
  background: $color-surface;
  color: $color-text;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5);
}

:deep(.hm-leaflet-popup .leaflet-popup-content) {
  margin: $space-3 $space-4;
  font-size: $fs-sm;
  line-height: $lh-normal;
}

:deep(.hm-leaflet-popup .leaflet-popup-tip) {
  background: $color-surface;
  border: 1px solid $color-border;
}

:deep(.hm-leaflet-popup .leaflet-popup-close-button) {
  color: $color-text-muted !important;
  padding: 6px 8px !important;

  &:hover {
    color: $color-text !important;
    background: transparent !important;
  }
}

:deep(.hm-popup-name) {
  font-weight: $fw-semibold;
  font-size: $fs-base;
  margin-bottom: $space-1;
  color: $color-text;
}

:deep(.hm-popup-meta) {
  color: $color-text-muted;
  font-size: $fs-xs;
  margin-bottom: $space-2;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

:deep(.hm-popup-stats) {
  display: flex;
  gap: $space-2;
  font-variant-numeric: tabular-nums;
  margin-bottom: $space-3;
  color: $color-text;
}

:deep(.hm-popup-sep) {
  color: $color-text-muted;
}

:deep(.hm-popup-link) {
  color: $color-primary;
  font-weight: $fw-semibold;
  text-decoration: none;

  &:hover { color: $color-primary-hover; }
}
</style>
