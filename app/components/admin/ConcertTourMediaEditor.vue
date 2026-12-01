<template>
  <section class="media-section">
    <div class="media-heading">
      <div><p class="eyebrow">MEDIA</p><h3>媒体</h3></div>
      <v-btn
        type="button" variant="text" color="secondary" size="small" prepend-icon="mdi-plus"
        :disabled="!loaded || loading || disabled" @click="addMedia"
      >添加媒体</v-btn>
    </div>
    <div>
      <v-alert v-if="!tourId" type="info" variant="tonal" density="compact">
        请先保存巡演基础信息，再配置媒体。
      </v-alert>
      <v-progress-linear v-else-if="loading" indeterminate color="primary" />
      <template v-else>
        <v-alert v-if="error" class="mb-3" type="error" variant="tonal" density="compact">{{ error }}</v-alert>
        <v-btn v-if="!loaded" type="button" variant="text" @click="load">重新加载媒体</v-btn>
        <template v-else>
          <v-btn v-if="conflict" type="button" variant="text" @click="reloadOpen = true">重新加载媒体</v-btn>
          <p v-if="!rows.length" class="relation-state">尚未配置媒体。</p>
          <v-alert v-if="eventError" class="mb-3" type="error" variant="tonal" density="compact">
            场次加载失败。
            <v-btn type="button" variant="text" size="small" @click="loadEvents(eventQuery)">重试</v-btn>
          </v-alert>
          <article v-for="(row, index) in rows" :key="row.key" class="media-row">
            <v-text-field v-model.trim="row.title" label="标题 *" maxlength="255" density="compact" :disabled="disabled" />
            <v-select v-model="row.source" label="来源 *" :items="mediaSourceItems" density="compact" :disabled="disabled" />
            <v-autocomplete
              v-model="row.event_id" label="场次 *" :items="eventItems" item-title="label" item-value="id"
              density="compact" no-filter clearable :loading="eventsLoading || selectedEventsLoading" :disabled="disabled"
              no-data-text="没有匹配的巡演场次" @update:search="value => searchEvents(value, row.event_id)"
            >
              <template v-if="hasMoreEvents" #append-item>
                <v-btn type="button" block variant="text" :loading="eventsLoading" @mousedown.prevent @click.stop="loadEvents(eventQuery, eventPage + 1)">
                  加载更多场次
                </v-btn>
              </template>
            </v-autocomplete>
            <v-select v-model="row.platform" label="平台 *" :items="mediaPlatformItems" density="compact" :disabled="disabled" />
            <v-btn type="button" icon="mdi-delete-outline" variant="text" color="error" aria-label="移除媒体" :disabled="disabled" @click="rows.splice(index, 1)" />
            <v-text-field
              v-model.trim="row.resource_url" class="media-resource-link" label="资源链接" type="url" maxlength="2048"
              density="compact" :disabled="disabled" :rules="[mediaResourceLinkRule]"
            />
          </article>
        </template>
      </template>
    </div>
    <v-dialog v-model="reloadOpen" max-width="420">
      <v-card title="重新加载媒体？">
        <v-card-text>重新加载会丢弃当前媒体草稿。</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn type="button" @click="reloadOpen = false">取消</v-btn>
          <v-btn type="button" color="primary" @click="reloadOpen = false; load()">重新加载</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { mediaPlatformItems, mediaSourceItems, useConcertAdminApi, type EventDTO, type TourMediaCollection, type TourMediaInput } from '@/api/concert-admin'
import { isApiError } from '@/api/http'
import { mediaResourceLinkRule } from '@/utils/concert-admin'

type MediaRow = Omit<TourMediaInput, 'event_id' | 'source' | 'platform'> & {
  key: string
  id?: number
  event_id: number | null
  source: TourMediaInput['source'] | null
  platform: TourMediaInput['platform'] | null
  resource_url: string
}

const props = defineProps<{ tourId: number | null; disabled: boolean }>()
const emit = defineEmits<{ 'dirty-change': [boolean] }>()
const { concertAdminApi } = useConcertAdminApi()

const rows = ref<MediaRow[]>([])
const baseline = ref('')
const loading = ref(false)
const loaded = ref(false)
const error = ref('')
const version = ref('')
const conflict = ref(false)
const reloadOpen = ref(false)
const snapshot = () => JSON.stringify(rows.value)
const dirty = computed(() => loaded.value && snapshot() !== baseline.value)
watch(dirty, value => emit('dirty-change', value))

const eventOptions = ref<{ id: number; label: string }[]>([])
const eventsLoading = ref(false)
const eventError = ref(false)
const eventQuery = ref('')
const eventPage = ref(0)
const hasMoreEvents = ref(false)
let eventRequest = 0

function toEventOption(event: EventDTO) {
  return { id: event.id, label: [event.official_name, event.local_date].filter(Boolean).join(' · ') }
}

const { items: eventItems, loading: selectedEventsLoading } = useConcertRelationOptions(
  eventOptions,
  () => rows.value.map(row => row.event_id),
  async id => {
    const event = await concertAdminApi.getEvent(id)
    if (event.tour_id !== props.tourId) throw new Error('场次不属于当前巡演')
    return toEventOption(event)
  },
  (id, pending) => ({ id, label: pending ? `载入场次 #${id}…` : `场次 #${id}` }),
)

async function loadEvents(query: string, page = 0) {
  if (!props.tourId) return
  const request = ++eventRequest
  eventQuery.value = query
  eventsLoading.value = true
  eventError.value = false
  if (page === 0) {
    hasMoreEvents.value = false
    eventOptions.value = eventOptions.value.filter(option => rows.value.some(row => row.event_id === option.id))
  }
  try {
    const result = await concertAdminApi.listEvents({ tour_id: props.tourId, q: query || undefined, page, page_size: 20 })
    if (request !== eventRequest) return
    const options = new Map(eventOptions.value.map(option => [option.id, option]))
    for (const event of result.items) options.set(event.id, toEventOption(event))
    eventOptions.value = [...options.values()]
    eventPage.value = page
    hasMoreEvents.value = result.pagination.has_more
  } catch {
    if (request === eventRequest) eventError.value = true
  } finally {
    if (request === eventRequest) eventsLoading.value = false
  }
}

function searchEvents(value: string, selectedId: number | null) {
  const query = value.trim()
  if (eventItems.value.some(option => option.id === selectedId && option.label === query)) return
  if (query !== eventQuery.value) void loadEvents(query)
}

function setRows(collection: TourMediaCollection) {
  rows.value = collection.items.map(({ id, title, source, event_id, platform, resource_url }) => ({
    id, key: String(id), title, source, event_id, platform, resource_url: resource_url ?? '',
  }))
  version.value = collection.version
  baseline.value = snapshot()
}

async function load() {
  if (!props.tourId) return
  loading.value = true
  error.value = ''
  try {
    setRows(await concertAdminApi.getTourMedia(props.tourId))
    conflict.value = false
    loaded.value = true
    void loadEvents('')
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : '加载媒体失败'
  } finally {
    loading.value = false
  }
}

function addMedia() {
  rows.value.push({ key: crypto.randomUUID(), title: '', source: null, event_id: null, platform: null, resource_url: '' })
}

async function save() {
  if (!props.tourId || !dirty.value) return true
  if (loading.value || conflict.value) return false
  const items: (TourMediaInput & { id?: number })[] = []
  for (const row of rows.value) {
    const title = row.title.trim()
    if (!title || title.length > 255 || !row.source || row.event_id === null || !row.platform) {
      error.value = '请填写有效的标题、来源、场次和平台。'
      return false
    }
    const linkValidation = mediaResourceLinkRule(row.resource_url)
    if (linkValidation !== true) {
      error.value = linkValidation
      return false
    }
    items.push({ id: row.id, title, source: row.source, event_id: row.event_id, platform: row.platform, resource_url: row.resource_url.trim() || null })
  }
  error.value = ''
  try {
    setRows(await concertAdminApi.replaceTourMedia(props.tourId, items, version.value))
    return true
  } catch (caught) {
    conflict.value = isApiError(caught) && caught.status === 409
    error.value = conflict.value ? '媒体列表已更新。当前草稿已保留，请核对后重新加载。' : caught instanceof Error ? caught.message : '保存媒体失败'
    return false
  }
}

onMounted(load)
defineExpose({ save })
</script>

<style scoped>
.media-section {
  display: grid;
  gap: 14px;
  margin-top: 8px;
  padding-top: 22px;
  border-top: 1px solid var(--site-border);
}

.media-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }

.media-heading h3 {
  margin: 3px 0 2px;
  font-size: 1.12rem;
}

.media-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
}

.media-resource-link { grid-column: 1 / -1; }

@media (max-width: 700px) {
  .media-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: 16px;
  }
}
</style>
