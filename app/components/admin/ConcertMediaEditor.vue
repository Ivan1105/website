<template>
  <div class="media-editor">
    <header class="d-flex justify-space-between align-center mb-6">
      <h2>{{ record ? '编辑媒体' : '新增媒体' }}</h2>
      <v-btn type="button" icon="mdi-close" variant="text" aria-label="关闭编辑器" :disabled="saving" @click="emit('cancel')" />
    </header>
    <v-alert v-if="error" class="mb-4" type="error" variant="tonal" density="compact">{{ error }}</v-alert>
    <v-form :disabled="saving" @submit.prevent="save">
      <v-text-field v-model.trim="title" label="标题 *" maxlength="255" :rules="[requiredTitle]" />
      <ConcertMediaRelationPicker
        :model-value="tourId" kind="tour" label="巡演 *" required
        :initial-option="record ? { id: record.tour_id, label: record.tour_name } : undefined"
        @update:model-value="selectTour"
      />
      <ConcertMediaRelationPicker
        :key="tourId ?? 0" v-model="eventId" kind="event" label="场次 *" required
        :tour-id="tourId" :disabled="tourId === null"
        :initial-option="initialEvent"
      />
      <div class="media-grid">
        <v-select v-model="source" label="来源 *" :items="mediaSourceItems" :rules="[requiredOption]" />
        <v-select v-model="platform" label="平台 *" :items="mediaPlatformItems" :rules="[requiredOption]" />
      </div>
      <v-text-field v-model.trim="resourceUrl" label="资源链接" type="url" maxlength="2048" :rules="[mediaResourceLinkRule]" />
      <footer class="d-flex justify-end ga-2">
        <v-btn type="button" variant="text" :disabled="saving" @click="emit('cancel')">取消</v-btn>
        <v-btn type="submit" color="primary" :loading="saving">保存</v-btn>
      </footer>
    </v-form>
  </div>
</template>

<script setup lang="ts">
import ConcertMediaRelationPicker from '@/components/ConcertMediaRelationPicker.vue'
import { mediaPlatformItems, mediaSourceItems, useConcertAdminApi, type ConcertMediaDTO, type TourMediaInput } from '@/api/concert-admin'
import { isApiError } from '@/api/http'
import { mediaResourceLinkRule } from '@/utils/concert-admin'

const props = defineProps<{ record: ConcertMediaDTO | null }>()
const emit = defineEmits<{ saved: []; cancel: []; 'dirty-change': [boolean] }>()
const { concertAdminApi } = useConcertAdminApi()
const title = ref(props.record?.title ?? '')
const tourId = ref(props.record?.tour_id ?? null)
const eventId = ref(props.record?.event_id ?? null)
const source = ref<TourMediaInput['source'] | null>(props.record?.source ?? null)
const platform = ref<TourMediaInput['platform'] | null>(props.record?.platform ?? null)
const resourceUrl = ref(props.record?.resource_url ?? '')
const error = ref('')
const saving = ref(false)
const initialEvent = ref(props.record ? {
  id: props.record.event_id,
  label: [props.record.event_name, props.record.event_date].filter(Boolean).join(' · '),
} : undefined)
const snapshot = () => JSON.stringify([title.value, tourId.value, eventId.value, source.value, platform.value, resourceUrl.value])
const baseline = snapshot()
watch([title, tourId, eventId, source, platform, resourceUrl], () => emit('dirty-change', snapshot() !== baseline))

const requiredTitle = (value: string) => Boolean(value?.trim()) || '请填写标题'
const requiredOption = (value: string | null) => Boolean(value) || '请选择一项'

function selectTour(id: number | null) {
  if (tourId.value === id) return
  eventId.value = null
  initialEvent.value = undefined
  tourId.value = id
}

async function save() {
  if (saving.value || !title.value.trim() || !tourId.value || !eventId.value || !source.value || !platform.value) return
  const linkValidation = mediaResourceLinkRule(resourceUrl.value)
  if (linkValidation !== true) {
    error.value = linkValidation
    return
  }
  const input = {
    title: title.value.trim(), tour_id: tourId.value, event_id: eventId.value, source: source.value, platform: platform.value,
    resource_url: resourceUrl.value.trim() || null,
  }
  error.value = ''
  saving.value = true
  try {
    if (props.record) await concertAdminApi.updateMedia(props.record.id, input)
    else await concertAdminApi.createMedia(input)
    emit('saved')
  } catch (caught) {
    error.value = isApiError(caught) ? caught.message : '保存媒体失败，请重试。'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.media-editor { padding: 24px 26px; }
.media-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
</style>
