<template>
  <article ref="card" class="venue-card">
    <div class="venue-card-details">
      <div class="venue-card-name">{{ venue.name }}</div>
      <div>{{ tourName }}</div>
      <div>{{ venue.address || venue.city }}</div>
      <ul v-if="venue.events.length" class="venue-card-schedule">
        <li v-for="(event, index) in venue.events" :key="index">
          {{ event.local_date || '日期待定' }} {{ event.local_start_time?.slice(0, 5) }}
        </li>
      </ul>
      <a v-if="mapUrl" :href="mapUrl" target="_blank" rel="noopener noreferrer">在地图中查看</a>
    </div>
    <img v-if="imageUrl" class="venue-card-map" :src="imageUrl"
      :alt="`${venue.name}的地图`" width="600" height="320" @error="imageUrl = undefined" />
  </article>
</template>

<script setup lang="ts">
import type { VenuePresentationItem } from '@/api/chat'

const props = defineProps<{
  venue: VenuePresentationItem
  tourName: string
  loadMap: (venueId: number) => Promise<string>
}>()

const card = ref<HTMLElement | null>(null)
const imageUrl = ref<string>()
const mapUrl = computed(() => {
  const { latitude, longitude, country_code, name } = props.venue
  if (latitude === null || longitude === null) return
  if (country_code?.trim().toUpperCase() === 'CN') {
    const params = new URLSearchParams({
      position: [longitude, latitude].join(','), name, src: 'mikubot', coordinate: 'gaode', callnative: '0',
    })
    return 'https://uri.amap.com/marker?' + params.toString()
  }
  const params = new URLSearchParams({ api: '1', query: [latitude, longitude].join(',') })
  return 'https://www.google.com/maps/search/?' + params.toString()
})

let observer: IntersectionObserver | undefined
let mounted = false

async function fetchMap() {
  try {
    const url = await props.loadMap(props.venue.venue_id)
    if (mounted) imageUrl.value = url
  } catch {
    // Keep the venue details and map link visible.
  }
}

onMounted(() => {
  mounted = true
  if (!card.value || !mapUrl.value) return
  if (typeof IntersectionObserver === 'undefined') {
    void fetchMap()
    return
  }
  observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer?.disconnect()
    if (mounted) void fetchMap()
  })
  observer.observe(card.value)
})

onBeforeUnmount(() => {
  mounted = false
  observer?.disconnect()
})
</script>

<style scoped>
.venue-card {
  background: var(--site-bg);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 0.75rem;
  overflow: hidden;
  overflow-wrap: anywhere;
  width: 100%;
}

.venue-card-details {
  padding: 0.75rem 1rem;
}

.venue-card-name {
  font-weight: 700;
}

.venue-card-schedule {
  margin-block: 0.375rem;
  padding-inline-start: 1.25rem;
}

.venue-card-map {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 600 / 320;
  object-fit: cover;
}
</style>
