<script setup lang="ts">
import L from 'leaflet'

const props = defineProps<{
  polyline: string
}>()

const mapEl = ref<HTMLDivElement>()
let map: L.Map | null = null

onMounted(() => {
  if (!mapEl.value) return
  const points = decodePolyline(props.polyline)
  if (points.length === 0) return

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

  const path = L.polyline(points, {
    color: '#fc5200',
    weight: 4,
    opacity: 0.95,
    lineJoin: 'round',
    lineCap: 'round',
  }).addTo(map)

  // Start marker (green) and end marker (orange) — circleMarker avoids the
  // bundler trouble with Leaflet's default icon image paths.
  L.circleMarker(points[0]!, {
    radius: 6,
    color: '#0f1115',
    fillColor: '#4ade80',
    fillOpacity: 1,
    weight: 2,
  }).addTo(map)

  L.circleMarker(points[points.length - 1]!, {
    radius: 6,
    color: '#0f1115',
    fillColor: '#fc5200',
    fillOpacity: 1,
    weight: 2,
  }).addTo(map)

  map.fitBounds(path.getBounds(), { padding: [20, 20] })
})

onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<template>
  <div ref="mapEl" class="map" />
</template>

<style lang="scss" scoped>
.map {
  width: 100%;
  height: 420px;
  border-radius: $radius-md;
  overflow: hidden;
  background: $color-surface-alt;
}

// Force the Leaflet attribution to stay readable on dark tiles
:deep(.leaflet-control-attribution) {
  background: rgba(15, 17, 21, 0.7) !important;
  color: $color-text-muted !important;

  a {
    color: $color-text-muted !important;
  }
}

:deep(.leaflet-bar) {
  border: 1px solid $color-border !important;
  background: $color-surface !important;
}

:deep(.leaflet-bar a) {
  background: $color-surface !important;
  color: $color-text !important;
  border-bottom-color: $color-border !important;

  &:hover {
    background: $color-surface-alt !important;
  }
}
</style>
