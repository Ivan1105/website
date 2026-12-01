<template>
  <article class="tour-media-card">
    <v-icon icon="mdi-play-box-multiple-outline" color="secondary" size="22" aria-hidden="true" />
    <div class="tour-media-details">
      <h3>{{ media.event_name }}</h3>
      <p>{{ tourName }}<template v-if="media.event_date"> · <time :datetime="media.event_date">{{ media.event_date }}</time></template></p>
      <p>{{ mediaPlatformLabels[media.platform] }} · {{ media.source }}</p>
      <a v-if="resourceUrl" :href="resourceUrl" target="_blank" rel="noopener noreferrer"
        class="tour-media-link">打开资源 <v-icon icon="mdi-open-in-new" size="14" aria-hidden="true" /></a>
      <p v-else>暂无资源链接</p>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { TourMediaPresentationItem } from '@/api/chat'
import { mediaPlatformLabels } from '@/api/concert-admin'
import { mediaResourceLink } from '@/utils/concert-admin'

const props = defineProps<{ media: TourMediaPresentationItem; tourName: string }>()
const resourceUrl = computed(() => mediaResourceLink(props.media.resource_url))
</script>

<style scoped>
.tour-media-card {
  display: flex;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--site-border);
  border-radius: 16px;
  background: var(--site-surface, rgb(var(--v-theme-surface)));
}

.tour-media-details { min-width: 0; overflow-wrap: anywhere; }
.tour-media-details h3 { font-size: 1rem; margin: 0 0 4px; }
.tour-media-details p { margin: 0 0 4px; font-size: 0.85rem; color: var(--site-muted); }
.tour-media-link { display: inline-flex; align-items: center; gap: 4px; margin-top: 4px; color: rgb(var(--v-theme-secondary)); }
</style>
