<script setup lang="ts">
import L from 'leaflet'

export interface CompareTrack {
  polyline: string
  color: string
  label: string
}

const props = defineProps<{
  tracks: CompareTrack[]
}>()

const mapEl = ref<HTMLDivElement>()
let map: L.Map | null = null
let layers: L.Layer[] = []

function clearLayers() {
  for (const l of layers) l.remove()
  layers = []
}

function draw() {
  if (!map) return
  clearLayers()

  const allBounds: L.LatLngBounds[] = []
  for (const track of props.tracks) {
    const points = decodePolyline(track.polyline)
    if (points.length === 0) continue

    const path = L.polyline(points, {
      color: track.color,
      weight: 4,
      opacity: 0.85,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(map)
    layers.push(path)

    const start = L.circleMarker(points[0]!, {
      radius: 5,
      color: '#0f1115',
      fillColor: track.color,
      fillOpacity: 1,
      weight: 2,
    })
      .bindTooltip(`${track.label} — départ`, { direction: 'top', offset: [0, -6] })
      .addTo(map)
    layers.push(start)

    const end = L.circleMarker(points[points.length - 1]!, {
      radius: 5,
      color: '#0f1115',
      fillColor: track.color,
      fillOpacity: 0.6,
      weight: 2,
    })
      .bindTooltip(`${track.label} — arrivée`, { direction: 'top', offset: [0, -6] })
      .addTo(map)
    layers.push(end)

    allBounds.push(path.getBounds())
  }

  if (allBounds.length > 0) {
    const union = allBounds.reduce((acc, b) => acc.extend(b), L.latLngBounds(allBounds[0]!.getSouthWest(), allBounds[0]!.getNorthEast()))
    map.fitBounds(union, { padding: [20, 20] })
  }
}

onMounted(() => {
  if (!mapEl.value) return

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

  draw()
})

watch(() => props.tracks, () => draw(), { deep: true })

onBeforeUnmount(() => {
  clearLayers()
  map?.remove()
  map = null
})
</script>

<template>
  <div ref="mapEl" class="compare-map" />
</template>

<style lang="scss" scoped>
.compare-map {
  width: 100%;
  height: 460px;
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

:deep(.leaflet-tooltip) {
  background: $color-surface !important;
  color: $color-text !important;
  border: 1px solid $color-border !important;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
}
</style>
