<script setup lang="ts">
import L from 'leaflet'

const props = defineProps<{
  startLatlng: number[] | null
  endLatlng: number[] | null
}>()

const mapEl = ref<HTMLDivElement>()
let map: L.Map | null = null

function asLatLng(coords: number[] | null): L.LatLngTuple | null {
  if (!coords || coords.length !== 2) return null
  return [coords[0]!, coords[1]!]
}

onMounted(() => {
  if (!mapEl.value) return
  const start = asLatLng(props.startLatlng)
  const end = asLatLng(props.endLatlng)
  if (!start && !end) return

  map = L.map(mapEl.value, {
    zoomControl: true,
    scrollWheelZoom: true,
  })

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
  }).addTo(map)

  const layer = L.featureGroup().addTo(map)

  if (start) {
    L.circleMarker(start, {
      radius: 7,
      color: '#0f1115',
      fillColor: '#4ade80',
      fillOpacity: 1,
      weight: 2,
    }).bindTooltip('Départ', { permanent: false }).addTo(layer)
  }

  if (end) {
    L.circleMarker(end, {
      radius: 7,
      color: '#0f1115',
      fillColor: '#fc5200',
      fillOpacity: 1,
      weight: 2,
    }).bindTooltip('Arrivée', { permanent: false }).addTo(layer)
  }

  if (start && end) {
    L.polyline([start, end], {
      color: '#fc5200',
      weight: 2,
      opacity: 0.5,
      dashArray: '4 6',
    }).addTo(layer)
  }

  map.fitBounds(layer.getBounds(), { padding: [40, 40], maxZoom: 15 })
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
  height: 320px;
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
