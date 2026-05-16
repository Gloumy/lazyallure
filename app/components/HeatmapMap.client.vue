<script setup lang="ts">
import L from 'leaflet'
import type { HeatmapItem } from '~~/shared/types/heatmap'

const props = defineProps<{
  items: HeatmapItem[]
}>()

const mapEl = ref<HTMLDivElement>()
let map: L.Map | null = null
let polylineGroup: L.FeatureGroup | null = null

function renderPolylines() {
  if (!map) return
  if (polylineGroup) {
    polylineGroup.remove()
  }
  polylineGroup = L.featureGroup().addTo(map)

  for (const item of props.items) {
    const points = decodePolyline(item.polyline)
    if (points.length < 2) continue
    L.polyline(points, {
      color: '#fc5200',
      weight: 1.5,
      opacity: 0.18,
      lineJoin: 'round',
      lineCap: 'round',
      smoothFactor: 2,
    }).addTo(polylineGroup)
  }

  const bounds = polylineGroup.getBounds()
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [20, 20] })
  } else {
    // Fallback view if no usable polylines
    map.setView([46.5, 2.5], 6)
  }
}

onMounted(() => {
  if (!mapEl.value) return

  map = L.map(mapEl.value, {
    renderer: L.canvas({ padding: 0.5 }),
    zoomControl: true,
    scrollWheelZoom: true,
    preferCanvas: true,
  })

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
  }).addTo(map)

  renderPolylines()
})

// Re-render if the items array changes (e.g., filter applied later)
watch(() => props.items, renderPolylines, { deep: false })

onBeforeUnmount(() => {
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
</style>
