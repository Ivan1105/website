<template>
  <v-autocomplete
    :model-value="modelValue" :label="label" :items="options" item-title="label" item-value="id"
    :disabled="disabled" :loading="loading" :hide-details="hideDetails" :rules="rules"
    clearable no-filter no-data-text="没有匹配的记录"
    @update:model-value="select" @update:search="search" @update:focused="focused => focused && search('')"
  >
    <template v-if="hasMore || failed" #append-item>
      <v-btn type="button" block variant="text" :loading="loading" @mousedown.prevent @click.stop="load(query, failed ? failedPage : page + 1)">
        {{ failed ? '加载失败，重试' : '加载更多' }}
      </v-btn>
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import { useConcertReadApi } from '@/api/concert-admin'

interface Option { id: number; label: string }
const props = defineProps<{
  modelValue: number | null
  label: string
  kind: 'tour' | 'event'
  tourId?: number | null
  initialOption?: Option
  disabled?: boolean
  hideDetails?: boolean
  required?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [number | null] }>()
const api = useConcertReadApi()
const rules = computed(() => props.required ? [(value: number | null) => value !== null && value !== undefined || '请选择一项'] : [])
const selected = ref(props.initialOption)
const results = ref<Option[]>([])
const options = computed(() => selected.value && !results.value.some(item => item.id === selected.value?.id)
  ? [selected.value, ...results.value] : results.value)
const loading = ref(false)
const failed = ref(false)
const failedPage = ref(0)
const hasMore = ref(false)
const page = ref(0)
const query = ref('')
let request = 0

async function load(term: string, nextPage = 0) {
  if (props.kind === 'event' && !props.tourId) return
  const current = ++request
  query.value = term
  loading.value = true
  failed.value = false
  if (nextPage === 0) hasMore.value = false
  try {
    const params = { q: term || undefined, page: nextPage, page_size: 20 }
    const response = props.kind === 'tour'
      ? await api.listTours(params)
      : await api.listEvents({ ...params, tour_id: props.tourId ?? undefined })
    if (current !== request) return
    const next = response.items.map(item => ({
      id: item.id,
      label: 'name' in item ? item.name : [item.official_name, item.local_date].filter(Boolean).join(' · '),
    }))
    const merged = new Map(nextPage === 0 ? [] : results.value.map(item => [item.id, item] as const))
    for (const item of next) merged.set(item.id, item)
    results.value = [...merged.values()]
    hasMore.value = response.pagination.has_more
    page.value = nextPage
  } catch {
    if (current === request) {
      failed.value = true
      failedPage.value = nextPage
    }
  } finally {
    if (current === request) loading.value = false
  }
}

function select(id: number | null) {
  selected.value = options.value.find(item => item.id === id)
  emit('update:modelValue', id)
}

function search(value: string) {
  const term = value?.trim() ?? ''
  if (term !== query.value && term !== selected.value?.label) void load(term)
}

onMounted(async () => {
  void load('')
  const id = props.modelValue
  if (props.kind !== 'tour' || id === null || selected.value) return
  try {
    const tour = await api.getTour(id)
    if (props.modelValue === id) selected.value = { id, label: tour.name }
  } catch {
    if (props.modelValue === id) selected.value = { id, label: `巡演 #${id}` }
  }
})
</script>
