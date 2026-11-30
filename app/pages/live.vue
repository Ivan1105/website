<template>
  <div class="knowledge-page site-container">
    <section class="knowledge-shell" aria-labelledby="knowledge-title">
      <header class="knowledge-heading">
        <div>
          <h1 id="knowledge-title">演出<span>。</span></h1>
          <p class="muted">浏览巡演、演出场次、媒体、歌单、场地、歌曲和资料来源。</p>
        </div>
        <div v-if="canMaintain" class="knowledge-heading-actions">
          <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreate">新增{{ currentConfig.singular }}</v-btn>
        </div>
      </header>

      <v-card class="knowledge-card surface-card">
        <v-tabs :model-value="section" color="secondary" show-arrows class="knowledge-tabs" @update:model-value="value => requestSection(String(value))">
          <v-tab v-for="item in sections" :key="item.value" :value="item.value"><v-icon :icon="item.icon" start />{{ item.label }}</v-tab>
        </v-tabs>

        <v-alert
          v-if="section === 'events' && selectedTourId" class="tour-context" color="secondary"
          icon="mdi-map-marker-path" variant="tonal" density="compact"
        >
          正在查看「{{ selectedTourLabel }}」的场次
          <template #append><v-btn variant="text" size="small" @click="clearEventFilters">查看全部场次</v-btn></template>
        </v-alert>

        <v-alert
          v-if="section === 'tours' && selectedSeriesId" class="tour-context" color="secondary"
          icon="mdi-layers-outline" variant="tonal" density="compact"
        >
          正在查看「{{ selectedSeriesLabel }}」的巡演
          <template #append><v-btn icon="mdi-close" variant="text" size="small" aria-label="清除系列筛选" @click="clearSeriesFilter" /></template>
        </v-alert>

        <v-alert v-if="selectedSongId" class="tour-context" color="secondary" icon="mdi-music-note" variant="tonal" density="compact">
          收录《{{ selectedSongName ?? ('歌曲 #' + selectedSongId) }}》的场次
          <template #append><v-btn variant="text" size="small" @click="clearEventFilters">查看全部场次</v-btn></template>
        </v-alert>

        <div v-if="section !== 'series'" class="knowledge-toolbar" :class="{ 'media-toolbar': section === 'media' }">
          <v-text-field
            v-model.trim="search" label="搜索" prepend-inner-icon="mdi-magnify" hide-details clearable
            :placeholder="currentConfig.searchPlaceholder" @keyup.enter="applyFilters" @click:clear="clearSearch"
          />
          <v-select
            v-if="filterItems.length" v-model="filter" class="knowledge-filter" :items="filterItems" label="筛选" hide-details clearable
            @update:model-value="applyFilters"
          />
          <template v-if="section === 'media'">
            <ConcertMediaRelationPicker v-model="mediaTourId" kind="tour" class="knowledge-filter" label="巡演" hide-details @update:model-value="applyFilters" />
            <v-select v-model="mediaSource" class="knowledge-filter" :items="mediaSourceItems" label="来源" hide-details clearable @update:model-value="applyFilters" />
            <v-select v-model="mediaPlatform" class="knowledge-filter" :items="mediaPlatformItems" label="平台" hide-details clearable @update:model-value="applyFilters" />
          </template>
          <v-btn variant="outlined" color="secondary" prepend-icon="mdi-filter-check-outline" :loading="loading" @click="applyFilters">应用</v-btn>
          <v-btn icon="mdi-refresh" variant="text" :loading="loading" aria-label="刷新列表" @click="loadItems(pagination.page)" />
        </div>

        <v-progress-linear v-if="loading && items.length" indeterminate color="primary" height="3" />
        <v-alert v-if="error" type="error" variant="tonal" density="comfortable" class="knowledge-alert">
          {{ error }}
          <template #append><v-btn variant="text" size="small" @click="loadItems(pagination.page)">重试</v-btn></template>
        </v-alert>

        <div v-if="loading && !items.length" class="knowledge-state" aria-live="polite">
          <v-progress-circular indeterminate color="primary" size="34" width="3" />
          <div><h2>正在加载{{ currentConfig.label }}</h2><p class="muted">请稍候。</p></div>
        </div>
        <div v-else-if="section === 'series' && (!error || seriesCards.length)" class="series-grid" :aria-busy="loading">
          <v-card v-for="item in seriesCards" :key="item.id" tag="article" variant="outlined" class="series-card">
            <a :href="seriesToursHref(item.id)" class="series-card-link" @click.exact.prevent="openSeriesTours(item.id)">
              <div class="series-cover" :style="{ backgroundPosition: seriesCoverPositions[item.slug] }" aria-hidden="true">
                <img
                  v-if="item.cover_path && !failedSeriesCovers.has(item.cover_path)"
                  :src="assetUrl(item.cover_path)" alt="" loading="lazy" decoding="async"
                  @error="failedSeriesCovers.add(item.cover_path)"
                >
              </div>
              <div class="series-card-copy">
                <h2>{{ item.name }}</h2>
                <p class="series-count">{{ item.tour_count }} 条巡演</p>
                <p v-if="item.description" class="series-description">{{ item.description }}</p>
                <v-icon icon="mdi-arrow-right" size="20" class="series-arrow" aria-hidden="true" />
              </div>
            </a>
            <div v-if="canMaintain" class="series-card-actions">
              <v-btn icon="mdi-pencil-outline" variant="text" size="small" :aria-label="'编辑' + item.name" @click="openEdit(item)" />
              <v-btn icon="mdi-delete-outline" variant="text" color="error" size="small" :aria-label="'删除' + item.name" @click="openDelete(item)" />
            </div>
          </v-card>
          <v-card v-if="unassignedTourCount !== null && pagination.page + 1 === totalPages" tag="article" variant="outlined" class="series-card series-card-other">
            <a :href="seriesToursHref('unassigned')" class="series-card-link" @click.exact.prevent="openSeriesTours('unassigned')">
              <div class="series-cover" aria-hidden="true">
                <img :src="assetUrl('/live/hatsune-miku.png')" alt="" loading="lazy" decoding="async">
              </div>
              <div class="series-card-copy">
                <h2>其他演出</h2>
                <p class="series-count">{{ unassignedTourCount }} 条巡演</p>
                <v-icon icon="mdi-arrow-right" size="20" class="series-arrow" aria-hidden="true" />
              </div>
            </a>
          </v-card>
        </div>

        <div v-else-if="section !== 'series' && !items.length && !error" class="knowledge-state">
          <span class="knowledge-state-icon"><v-icon :icon="currentConfig.icon" size="30" /></span>
          <div><h2>{{ selectedSongId && !search && !filter && !selectedTourId ? '暂无场次收录这首歌曲' : '暂无' + currentConfig.label }}</h2><p v-if="canMaintain && !selectedSongId" class="muted">可以从右上角新增资料。</p></div>
        </div>

        <div v-else-if="section !== 'series'" class="knowledge-table-wrap" :aria-busy="loading">
          <v-table class="knowledge-table" hover>
            <thead>
              <tr>
                <th v-if="section === 'songs'" class="vocalist-column"><span class="sr-only">歌手颜色</span></th>
                <th>{{ currentConfig.primaryColumn }}</th>
                <th>{{ currentConfig.secondaryColumn }}</th>
                <template v-if="section === 'media'"><th>场次</th><th>来源</th><th>平台</th></template>
                <th v-if="section === 'songs'">P主</th>
                <template v-if="section === 'tours'">
                  <th>主办方</th>
                  <th>场次</th>
                </template>
                <th v-if="section === 'events'">城市</th>
                <th v-if="section === 'events'" :aria-sort="mikuSort === 'desc' ? 'descending' : mikuSort === 'asc' ? 'ascending' : 'none'">
                  <v-btn
                    variant="text" density="compact" size="small" class="px-2"
                    :append-icon="mikuSort === 'desc' ? 'mdi-arrow-down' : mikuSort === 'asc' ? 'mdi-arrow-up' : 'mdi-swap-vertical'"
                    :aria-label="mikuSort === 'desc' ? '按含葱量升序' : mikuSort === 'asc' ? '恢复默认排序' : '按含葱量降序'"
                    @click="toggleMikuSort"
                  >含葱量</v-btn>
                </th>
                <th v-if="section === 'sources'">状态</th>
                <th v-if="canMaintain || section === 'songs'" class="actions-column">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in items" :key="`${section}-${item.id}`">
                <td v-if="section === 'songs'" class="vocalist-column">
                  <span class="vocalist-marker" role="img" :aria-label="vocalistColorLabel(item)">
                    <span
                      v-for="color in vocalistColors(item)" :key="color"
                      class="vocalist-marker-segment" :style="{ backgroundColor: `var(--vocalist-${color})` }"
                    />
                  </span>
                </td>
                <td>
                  <div class="primary-cell">
                    <div class="primary-cell-text">
                      <a
                        v-if="isTour(item)" :href="tourEventsHref(item)" class="tour-name-link"
                        @click.prevent="openTourEvents(item)"
                      >
                        {{ primaryText(item) }}
                      </a>
                      <button v-else-if="isEvent(item)" type="button" class="event-name-link" @click="openSetlist(item)">{{ primaryText(item) }}</button>
                      <strong v-else>{{ primaryText(item) }}</strong>
                      <span v-if="section === 'songs' && 'producer' in item && item.aliases?.length">别名 · {{ item.aliases.join('、') }}</span>
                      <span v-if="!('event_name' in item)">{{ itemSlug(item) }}</span>
                      <span v-if="isTour(item) && item.aliases?.length">别名 · {{ item.aliases.join('、') }}</span>
                      <span v-if="isTour(item) && item.theme_song">主题曲 · {{ item.theme_song.title }}</span>
                    </div>
                    <v-chip
                      v-if="isTour(item) || isEvent(item)" class="primary-cell-status"
                      size="small" variant="tonal" :color="statusColor(item)"
                    >{{ statusText(item) }}</v-chip>
                  </div>
                </td>
                <template v-if="isTour(item)">
                  <td>{{ [item.start_date, item.end_date].filter(Boolean).join(' — ') || '日期未设置' }}</td>
                  <td>{{ item.organizer || '—' }}</td>
                  <td>{{ item.event_count ?? 0 }} 场</td>
                </template>
                <template v-else-if="isEvent(item)">
                  <td>{{ formatDate(item.local_date) }}</td>
                  <td>{{ item.city || '—' }}</td>
                </template>
                <template v-else-if="section === 'songs' && 'producer' in item">
                  <td>{{ item.singer || '—' }}</td>
                  <td>{{ item.producer || '—' }}</td>
                </template>
                <template v-else-if="'event_name' in item">
                  <td>{{ item.tour_name }}</td>
                  <td>{{ [item.event_name, item.event_date].filter(Boolean).join(' · ') }}</td>
                  <td>{{ item.source }}</td>
                  <td>{{ mediaPlatformLabels[item.platform] }}</td>
                </template>
                <td v-else>{{ secondaryText(item) }}</td>
                <td v-if="section === 'events'">{{ isEvent(item) && item.miku_percent !== null ? `${item.miku_percent}%（${item.miku_solo_count}/${item.setlist_count}）` : '—' }}</td>
                <td v-if="section === 'sources' && 'source_type' in item"><v-chip size="small" variant="tonal" :color="statusColor(item)">{{ statusText(item) }}</v-chip></td>
                <td v-if="canMaintain || section === 'songs'" class="actions-column">
                  <v-btn
                    v-if="section === 'songs' && 'producer' in item" icon variant="text" size="small"
                    :aria-label="'反查' + item.title + '的演出场次'" @click="openSongEvents(item)"
                  >
                    <v-icon icon="mdi-magnify" />
                    <v-tooltip activator="parent" location="top">反查演出场次</v-tooltip>
                  </v-btn>
                  <v-btn
                    v-if="canMaintain && section === 'events'" icon="mdi-content-copy" variant="text" size="small"
                    :aria-label="`复制${primaryText(item)}`" @click="openCopy(item)"
                  />
                  <v-btn v-if="canMaintain" icon="mdi-pencil-outline" variant="text" size="small" aria-label="编辑" @click="openEdit(item)" />
                  <v-btn v-if="canMaintain" icon="mdi-delete-outline" variant="text" color="error" size="small" aria-label="删除" @click="openDelete(item)" />
                </td>
              </tr>
            </tbody>
          </v-table>
        </div>

        <footer v-if="pagination.total > PAGE_SIZE" class="knowledge-pagination">
          <span>共 {{ pagination.total }} 条 · 第 {{ pagination.page + 1 }} / {{ totalPages }} 页</span>
          <v-pagination :model-value="pagination.page + 1" :length="totalPages" :disabled="loading" :total-visible="5" rounded="circle" @update:model-value="page => loadItems(page - 1)" />
        </footer>
      </v-card>
    </section>

    <v-navigation-drawer
      v-if="canMaintain" :model-value="editorOpen" location="right" temporary :width="mobile ? '100%' : 800" class="knowledge-drawer"
      @update:model-value="handleDrawerModel"
    >
      <ConcertEventEditor
        v-if="section === 'events'" :record="editingRecord as EventDTO | null" :copy-source="copyingRecord"
        @saved="handleEventSaved" @cancel="requestCloseEditor" @dirty-change="dirty = $event" @switch-resource="requestSection"
      />
      <ConcertMediaEditor
        v-else-if="section === 'media' && editorOpen" :key="referenceEditorKey" :record="editingRecord as ConcertMediaDTO | null"
        @saved="handleMediaSaved" @cancel="requestCloseEditor" @dirty-change="dirty = $event"
      />
      <ConcertReferenceEditor
        v-else-if="section !== 'media'" :key="referenceEditorKey" :resource="section" :record="editingRecord as ReferenceRecord | null"
        @saved="handleReferenceSaved" @cancel="requestCloseEditor" @dirty-change="dirty = $event" @switch-resource="requestSection"
      />
    </v-navigation-drawer>

    <v-navigation-drawer v-model="setlistDrawerOpen" location="right" temporary :width="mobile ? '100%' : 560" class="setlist-drawer">
      <header class="setlist-drawer-header">
        <div>
          <p class="eyebrow">SETLIST / 歌单</p>
          <div class="setlist-heading">
            <h2>{{ setlistEvent ? primaryText(setlistEvent) : '场次歌单' }}</h2>
            <v-btn
              icon="mdi-content-copy"
              variant="text"
              color="secondary"
              size="small"
              aria-label="复制歌单"
              title="复制歌单"
              :disabled="setlistLoading || !!setlistError || !visibleSetlistItems.length"
              @click="copySetlist"
            />
          </div>
          <p v-if="setlistEvent" class="muted">{{ secondaryText(setlistEvent) }}</p>
          <div class="setlist-controls">
            <span v-if="setlistEvent" class="muted">
              含葱量：{{ setlistEvent.miku_percent !== null ? `${setlistEvent.miku_percent}%` : '—' }}<span v-if="!setlistLoading && !setlistError">（{{ mikuSoloItems.length }}/{{ setlistItems.length }}）</span>
            </span>
            <v-switch v-model="mikuOnly" label="一键去渍" color="primary" density="compact" hide-details />
          </div>
        </div>
        <v-btn icon="mdi-close" variant="text" aria-label="关闭歌单" @click="closeSetlist" />
      </header>
      <v-alert v-if="setlistError" type="error" variant="tonal" density="comfortable" class="setlist-alert">{{ setlistError }}<template #append><v-btn variant="text" size="small" @click="setlistEvent && loadSetlist(setlistEvent)">重试</v-btn></template></v-alert>
      <div v-if="setlistLoading" class="setlist-state" aria-live="polite"><v-progress-circular indeterminate color="primary" size="30" width="3" /><span>正在加载歌单…</span></div>
      <div v-else-if="!setlistError && !setlistItems.length" class="setlist-state"><v-icon icon="mdi-music-note-off-outline" size="34" /><span>该场次尚未维护歌单。</span></div>
      <div v-else-if="!setlistError && !visibleSetlistItems.length" class="setlist-state">暂无 Miku 独唱曲目。</div>
      <v-list v-else-if="!setlistError" lines="two" class="setlist-list" aria-label="场次歌单"><v-list-item v-for="item in visibleSetlistItems" :key="item.id" class="setlist-item"><template #prepend><span class="setlist-vocalist-marker" role="img" :aria-label="`歌手颜色：${item.song?.singer || '其他或未设置'}`"><span v-for="color in setlistVocalistColors(item)" :key="color" class="setlist-vocalist-segment" :style="{ backgroundColor: `var(--vocalist-${color})` }" /></span><span class="setlist-position-wrap"><span class="setlist-position">{{ item.position }}</span><span v-if="item.is_tape_song" class="setlist-tape-mark" aria-label="彩带曲">🎊</span></span></template><v-list-item-title>{{ item.song?.title ?? `歌曲 #${item.song_id ?? '未知'}` }}<span v-if="item.version_label" class="setlist-version">（{{ item.version_label }}）</span></v-list-item-title><v-list-item-subtitle><span class="setlist-meta"><span>{{ [item.song?.singer || '歌手未设置', item.song?.producer].filter(Boolean).join(' / ') }}</span></span><span v-if="item.is_encore || item.is_medley || item.is_tape_song || item.notes" class="setlist-details">{{ [item.is_encore ? '返场' : '', item.is_medley ? 'Medley' : '', item.is_tape_song ? '彩带曲' : '', item.notes ?? ''].filter(Boolean).join(' · ') }}</span></v-list-item-subtitle></v-list-item></v-list>
    </v-navigation-drawer>

    <v-dialog v-if="canMaintain" v-model="deleteOpen" max-width="520" :persistent="deleting">
      <v-card title="确认删除">
        <v-card-text>
          <p>确定删除 <strong>{{ deletingItem ? primaryText(deletingItem) : '' }}</strong> 吗？</p>
          <p v-if="section !== 'media'" class="muted">若该记录仍被其他资料引用，后端将拒绝删除。</p>
          <v-alert v-if="deleteError" type="error" variant="tonal" density="compact" class="mt-4">{{ deleteError }}</v-alert>
        </v-card-text>
        <v-card-actions><v-spacer /><v-btn variant="text" :disabled="deleting" @click="closeDelete">取消</v-btn><v-btn color="error" :loading="deleting" @click="confirmDelete">确认删除</v-btn></v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-if="canMaintain" v-model="discardOpen" max-width="500" persistent>
      <v-card title="放弃未保存的修改？">
        <v-card-text><p>当前编辑内容尚未保存。继续操作将丢失这些修改。</p></v-card-text>
        <v-card-actions><v-spacer /><v-btn variant="text" @click="cancelDiscard">继续编辑</v-btn><v-btn color="error" @click="confirmDiscard">放弃修改</v-btn></v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar v-model="successOpen" color="success" location="bottom" :timeout="2600">{{ successMessage }}</v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import ConcertEventEditor from '@/components/admin/ConcertEventEditor.vue'
import ConcertReferenceEditor from '@/components/admin/ConcertReferenceEditor.vue'
import ConcertMediaEditor from '@/components/admin/ConcertMediaEditor.vue'
import ConcertMediaRelationPicker from '@/components/ConcertMediaRelationPicker.vue'
import {
  EVENT_STATUSES, EVENT_TYPES, SOURCE_RELIABILITIES, SOURCE_TYPES, TOUR_STATUSES,
  isApiError, useConcertAdminApi,
  type ConcertPaginationDTO, type ConcertResource, type EventDTO,
  type SongDTO, type SourceDTO, type TourDTO, type VenueDTO,
} from '@/api'
import {
  mediaPlatformItems, mediaPlatformLabels, mediaSourceItems, useConcertReadApi,
  type ConcertMediaDTO,
  type PublicSeriesDTO, type SeriesDTO, type PublicEventDTO, type PublicSetlistItemDTO, type PublicSongDTO, type PublicSourceDTO, type PublicTourDTO, type PublicVenueDTO,
} from '@/api/concert-admin'
import { useAppStore } from '@/stores/app'
import {
  enumItems, eventStatusLabels, eventTypeLabels, formatDate,
  sourceReliabilityLabels, sourceTypeLabels, tourStatusLabels,
} from '@/utils/concert-admin'

type SeriesFilter = number | 'unassigned'
const seriesCoverPositions: Readonly<Partial<Record<string, string>>> = {
  'magical-mirai': 'left top',
  'miku-expo': 'right top',
  'miku-with-you': 'left center',
  'snow-miku-live': 'right center',
  'miku-kodo-special-live': 'left bottom',
  'miku-japan-tour': 'right bottom',
  mikupa: 'right bottom',
}
const { assetUrl } = useAssetUrl()
const failedSeriesCovers = reactive(new Set<string>())
type KnowledgeRecord = PublicSeriesDTO | PublicEventDTO | PublicTourDTO | PublicVenueDTO | PublicSongDTO | PublicSourceDTO | ConcertMediaDTO
type EditableRecord = EventDTO | ReferenceRecord | ConcertMediaDTO
type ViewSetlistItem = PublicSetlistItemDTO & { notes?: string | null }
type ReferenceRecord = SeriesDTO | TourDTO | VenueDTO | SongDTO | SourceDTO
type VocalistColor = 'miku' | 'rin' | 'len' | 'luka' | 'meiko' | 'kaito' | 'teto' | 'other'
interface SectionConfig { value: ConcertResource; label: string; singular: string; icon: string; primaryColumn: string; secondaryColumn: string; searchPlaceholder: string }

const PAGE_SIZE = 20
const vocalistColorMap: Readonly<Record<string, VocalistColor>> = {
  '初音ミク': 'miku',
  '鏡音リン': 'rin',
  '鏡音レン': 'len',
  '巡音ルカ': 'luka',
  MEIKO: 'meiko',
  KAITO: 'kaito',
  '重音テト': 'teto',
}
const sections: SectionConfig[] = [
  { value: 'series', label: '系列', singular: '系列', icon: 'mdi-layers-outline', primaryColumn: '系列', secondaryColumn: '巡演数量 / 简介', searchPlaceholder: '搜索系列名称、原文名称或 slug' },
  { value: 'tours', label: '巡演', singular: '巡演', icon: 'mdi-map-marker-path', primaryColumn: '巡演', secondaryColumn: '日期', searchPlaceholder: '搜索巡演名称、别名、主办方或 slug' },
  { value: 'events', label: '演出场次', singular: '场次', icon: 'mdi-calendar-star-outline', primaryColumn: '场次', secondaryColumn: '日期', searchPlaceholder: '搜索场次名称、城市或 slug' },
  { value: 'media', label: '媒体', singular: '媒体', icon: 'mdi-play-box-multiple-outline', primaryColumn: '标题', secondaryColumn: '巡演', searchPlaceholder: '搜索媒体标题、巡演或场次' },
  { value: 'venues', label: '场地', singular: '场地', icon: 'mdi-stadium-outline', primaryColumn: '场地', secondaryColumn: '位置 / 时区', searchPlaceholder: '搜索场地、城市或 slug' },
  { value: 'songs', label: '歌曲', singular: '歌曲', icon: 'mdi-music-note-outline', primaryColumn: '歌曲', secondaryColumn: '歌手', searchPlaceholder: '搜索歌名、歌手、P主或 slug' },
  { value: 'sources', label: '资料来源', singular: '来源', icon: 'mdi-link-variant', primaryColumn: '来源', secondaryColumn: '发布方 / URL', searchPlaceholder: '搜索标题、发布方或 URL' },
]

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const { mobile } = useDisplay()
const { concertAdminApi } = useConcertAdminApi()
const concertReadApi = useConcertReadApi()
const canMaintain = computed(() => appStore.authInitialized && !appStore.userInfoLoading
  && !appStore.userInfoError && appStore.isLoggedIn && appStore.userInfo?.role === 'admin')
const browseApi = computed(() => canMaintain.value ? concertAdminApi : concertReadApi)
const section = ref<ConcertResource>(parseSection(route.query.section))
const selectedTourId = ref<number | null>(section.value === 'events' ? parseConcertId(route.query.tour_id) : null)
const selectedTourName = ref<string | null>(null)
const selectedSongId = ref<number | null>(section.value === 'events' ? parseConcertId(route.query.song_id) : null)
const selectedSongName = ref<string | null>(null)
let lastEventSongId: number | null = null
const selectedSeriesId = ref<SeriesFilter | null>(section.value === 'tours' ? parseSeriesFilter(route.query.series_id) : null)
const selectedSeriesName = ref<string | null>(null)
const unassignedTourCount = ref<number | null>(null)
const selectedSeriesLabel = computed(() => selectedSeriesId.value === 'unassigned'
  ? '其他演出' : selectedSeriesName.value ?? ('系列 #' + selectedSeriesId.value))
const items = ref<KnowledgeRecord[]>([])
const seriesCards = computed(() => items.value.filter(item => 'tour_count' in item))
const pagination = ref<ConcertPaginationDTO>({ page: 0, page_size: PAGE_SIZE, total: 0, has_more: false })
const search = ref('')
const filter = ref<string | null>(null)
const mediaTourId = ref<number | null>(null)
const mediaSource = ref<ConcertMediaDTO['source'] | null>(null)
const mediaPlatform = ref<ConcertMediaDTO['platform'] | null>(null)
const mikuSort = ref<'asc' | 'desc' | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const editorOpen = ref(false)
const referenceEditorVersion = ref(0)
const editingRecord = ref<EditableRecord | null>(null)
const copyingRecord = ref<EventDTO | null>(null)
const dirty = ref(false)
const deleteOpen = ref(false)
const deletingItem = ref<KnowledgeRecord | null>(null)
const deleting = ref(false)
const deleteError = ref<string | null>(null)
const discardOpen = ref(false)
const pendingAction = ref<(() => void) | null>(null)
const pendingRoute = ref<string | null>(null)
const successOpen = ref(false)
const successMessage = ref('保存成功')
const setlistDrawerOpen = ref(false)
const setlistEvent = ref<PublicEventDTO | null>(null)
const setlistItems = ref<ViewSetlistItem[]>([])
const mikuOnly = ref(false)
const mikuSoloItems = computed(() => setlistItems.value.filter(item => {
  const vocalists = setlistVocalistColors(item)
  return vocalists.length === 1 && vocalists[0] === 'miku'
}))
const visibleSetlistItems = computed(() => mikuOnly.value ? mikuSoloItems.value : setlistItems.value)
const setlistLoading = ref(false)
const setlistError = ref<string | null>(null)
const referenceEditorKey = computed(() => `${section.value}-${editingRecord.value?.id ?? 'new'}-${referenceEditorVersion.value}`)

const currentConfig = computed(() => sections.find(item => item.value === section.value) ?? sections[0]!)
const totalPages = computed(() => Math.max(1, Math.ceil(pagination.value.total / pagination.value.page_size)))
const selectedTourLabel = computed(() => selectedTourName.value ?? `巡演 #${selectedTourId.value}`)
const filterItems = computed(() => {
  if (section.value === 'events') return enumItems(eventStatusLabels)
  if (section.value === 'tours') return enumItems(tourStatusLabels)
  if (section.value === 'sources') return enumItems(sourceTypeLabels)
  return []
})

useSeoMeta({ title: '演出 · Ivan1105' })

let pageOverflow = { html: '', body: '' }
let pageScrollLocked = false
watch([editorOpen, setlistDrawerOpen], ([editorOpenValue, setlistOpen]) => {
  if (!import.meta.client) return
  const shouldLock = editorOpenValue || setlistOpen
  if (shouldLock && !pageScrollLocked) {
    pageOverflow = { html: document.documentElement.style.overflow, body: document.body.style.overflow }
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    pageScrollLocked = true
  } else if (!shouldLock && pageScrollLocked) {
    document.documentElement.style.overflow = pageOverflow.html
    document.body.style.overflow = pageOverflow.body
    pageScrollLocked = false
  }
})
onBeforeUnmount(() => {
  if (!import.meta.client) return
  if (pageScrollLocked) {
    document.documentElement.style.overflow = pageOverflow.html
    document.body.style.overflow = pageOverflow.body
  }
})

const listStates = new Map<string, { search: string; filter: string | null; page: number; mikuSort: typeof mikuSort.value }>()
const sectionParents = new Map<ConcertResource, SeriesFilter | null>()
const listStateKey = (resource: ConcertResource, parentId: SeriesFilter | null, songId: number | null) =>
  [resource, parentId, songId].join(':')
let listRequestVersion = 0
let setlistRequestVersion = 0
let tourRequestVersion = 0
let songRequestVersion = 0
let seriesRequestVersion = 0

watch(canMaintain, (allowed) => {
  if (!allowed) {
    resetEditor()
    closeDelete()
    cancelDiscard()
    successOpen.value = false
  }
  if (setlistEvent.value && setlistDrawerOpen.value) {
    setlistItems.value = []
    void loadSetlist(setlistEvent.value)
  }
  items.value = []
  void loadSelectedTour()
  void loadSelectedSong()
  void loadSelectedSeries()
  void loadItems(pagination.value.page)
})

watch(() => [route.query.section, route.query.tour_id, route.query.series_id, route.query.song_id] as const, ([sectionQuery, tourIdQuery, seriesIdQuery, songIdQuery]) => {
  const nextSection = parseSection(sectionQuery)
  const nextTourId = nextSection === 'events' ? parseConcertId(tourIdQuery) : null
  const nextSeriesId = nextSection === 'tours' ? parseSeriesFilter(seriesIdQuery) : null
  const nextSongId = nextSection === 'events' ? parseConcertId(songIdQuery) : null
  if (nextSection === section.value && nextTourId === selectedTourId.value && nextSeriesId === selectedSeriesId.value && nextSongId === selectedSongId.value) return
  const currentParentId = selectedTourId.value ?? selectedSeriesId.value
  listStates.set(listStateKey(section.value, currentParentId, selectedSongId.value), {
    search: search.value, filter: filter.value, page: pagination.value.page, mikuSort: mikuSort.value,
  })
  sectionParents.set(section.value, currentParentId)
  if (section.value === 'events') lastEventSongId = selectedSongId.value
  const saved = listStates.get(listStateKey(nextSection, nextTourId ?? nextSeriesId, nextSongId))
  section.value = nextSection
  selectedTourId.value = nextTourId
  selectedTourName.value = null
  selectedSongId.value = nextSongId
  selectedSongName.value = null
  selectedSeriesId.value = nextSeriesId
  selectedSeriesName.value = null
  unassignedTourCount.value = null
  search.value = saved?.search ?? ''
  filter.value = saved?.filter ?? null
  mikuSort.value = saved?.mikuSort ?? null
  pagination.value = { page: saved?.page ?? 0, page_size: PAGE_SIZE, total: 0, has_more: false }
  items.value = []
  void loadSelectedTour()
  void loadSelectedSong()
  void loadSelectedSeries()
  void loadItems(saved?.page ?? 0)
})
watch(dirty, value => { if (!value) pendingRoute.value = null })

onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  void loadSelectedTour()
  void loadSelectedSong()
  void loadSelectedSeries()
  void loadItems(0)
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  pendingRoute.value = to.fullPath
  discardOpen.value = true
  return false
})

async function loadItems(page: number) {
  const version = ++listRequestVersion
  loading.value = true
  error.value = null
  try {
    const query: Record<string, string | number | undefined> = { page, page_size: PAGE_SIZE, q: search.value || undefined }
    if (section.value === 'events' && selectedTourId.value) query.tour_id = selectedTourId.value
    if (section.value === 'events' && selectedSongId.value) query.song_id = selectedSongId.value
    if (section.value === 'events' && mikuSort.value) query.miku_sort = mikuSort.value
    if (section.value === 'tours' && selectedSeriesId.value) query.series_id = selectedSeriesId.value
    if (filter.value) {
      if (section.value === 'sources') query.source_type = filter.value
      else query.status = filter.value
    }
    const api = browseApi.value
    if (section.value === 'series') {
      const [series, unassigned] = await Promise.all([
        api.listSeries({ page, page_size: PAGE_SIZE }),
        api.listTours({ series_id: 'unassigned', page_size: 1 }),
      ])
      if (version !== listRequestVersion) return
      items.value = series.items
      pagination.value = series.pagination
      unassignedTourCount.value = unassigned.pagination.total
      return
    }
    const result = section.value === 'media' ? await concertReadApi.listMedia({
      ...query, tour_id: mediaTourId.value ?? undefined, source: mediaSource.value ?? undefined, platform: mediaPlatform.value ?? undefined,
    })
      : section.value === 'events' ? await api.listEvents(query)
      : section.value === 'tours' ? await api.listTours(query)
        : section.value === 'venues' ? await api.listVenues(query)
          : section.value === 'songs' ? await api.listSongs(query)
            : await api.listSources(query)
    if (version !== listRequestVersion) return
    const lastPage = Math.max(0, Math.ceil(result.pagination.total / PAGE_SIZE) - 1)
    if (section.value === 'media' && page > lastPage && !result.items.length) {
      await loadItems(lastPage)
      return
    }
    items.value = result.items
    pagination.value = result.pagination
  } catch (caught) {
    if (version === listRequestVersion) error.value = isApiError(caught) ? caught.message : '暂时无法加载资料，请稍后重试。'
  } finally {
    if (version === listRequestVersion) loading.value = false
  }
}

function applyFilters() { void loadItems(0) }
function toggleMikuSort() {
  mikuSort.value = mikuSort.value === null ? 'desc' : mikuSort.value === 'desc' ? 'asc' : null
  void loadItems(0)
}
function clearSearch() { search.value = ''; void loadItems(0) }
function openCreate() { if (!canMaintain.value) return; referenceEditorVersion.value += 1; editingRecord.value = null; copyingRecord.value = null; dirty.value = false; editorOpen.value = true }
function openEdit(item: KnowledgeRecord) { if (!canMaintain.value || !isEditableRecord(item)) return; editingRecord.value = item; copyingRecord.value = null; dirty.value = false; editorOpen.value = true }
function openSetlist(item: PublicEventDTO) { runGuarded(() => { setlistEvent.value = item; mikuOnly.value = false; setlistItems.value = []; setlistError.value = null; setlistDrawerOpen.value = true; void loadSetlist(item) }) }
async function loadSetlist(event: PublicEventDTO) {
  const version = ++setlistRequestVersion
  setlistError.value = null
  setlistLoading.value = true
  try {
    const result = await browseApi.value.getSetlist(event.id)
    if (version === setlistRequestVersion && setlistEvent.value?.id === event.id) setlistItems.value = result
  } catch (caught) {
    if (version === setlistRequestVersion && setlistEvent.value?.id === event.id) setlistError.value = isApiError(caught) ? caught.message : '暂时无法加载歌单，请稍后重试。'
  } finally {
    if (version === setlistRequestVersion && setlistEvent.value?.id === event.id) setlistLoading.value = false
  }
}
async function copySetlist() {
  const event = setlistEvent.value
  if (!event || setlistLoading.value || setlistError.value || !visibleSetlistItems.value.length) return

  const lines = visibleSetlistItems.value.map((item) => {
    const title = item.song?.title ?? `歌曲 #${item.song_id ?? '未知'}`
    const singer = item.song?.singer?.trim() || '歌手未设置'
    return `${item.position}. ${title} / ${singer}`
  })
  const text = [primaryText(event), [formatDate(event.local_date), event.city].filter(Boolean).join('·'), ...lines].join('\n')
  try {
    await navigator.clipboard.writeText(text)
    successMessage.value = '歌单已复制'
    successOpen.value = true
  } catch {
    appStore.setNotice('无法复制歌单，请检查浏览器剪贴板权限后重试。')
  }
}

function closeSetlist() { ++setlistRequestVersion; setlistLoading.value = false; setlistDrawerOpen.value = false; setlistEvent.value = null; setlistItems.value = []; setlistError.value = null }
function setlistVocalistColors(item: ViewSetlistItem): VocalistColor[] {
  if (!item.song?.singer?.trim()) return ['other']
  return [...new Set(item.song.singer.split(/[、,，/]+/).map(singer => vocalistColorMap[singer.trim()] ?? 'other'))]
}
function tourEventsHref(tour: PublicTourDTO): string { return `/live?section=events&tour_id=${tour.id}` }
function openTourEvents(tour: PublicTourDTO) {
  runGuarded(() => {
    resetEditor()
    void router.push({ query: { ...route.query, section: 'events', tour_id: tour.id, series_id: undefined, song_id: undefined } })
  })
}
function openCopy(item: KnowledgeRecord) {
  if (!canMaintain.value || !isEditableRecord(item) || !('official_name' in item)) return
  editingRecord.value = null
  copyingRecord.value = item
  dirty.value = false
  editorOpen.value = true
}
function handleDrawerModel(open: boolean) { if (!open) requestCloseEditor() }
function requestCloseEditor() { runGuarded(resetEditor) }
function resetEditor() { editorOpen.value = false; editingRecord.value = null; copyingRecord.value = null; dirty.value = false }

function requestSection(value: string) {
  const next = parseSection(value)
  if (next === section.value) return
  runGuarded(() => {
    resetEditor()
    void router.push({ query: { ...route.query, section: next, song_id: next === 'events' ? lastEventSongId ?? undefined : undefined, tour_id: next === 'events' ? sectionParents.get(next) ?? undefined : undefined, series_id: next === 'tours' ? sectionParents.get(next) ?? undefined : undefined } })
  })
}

function seriesToursHref(id: SeriesFilter): string { return '/live?section=tours&series_id=' + id }

function openSeriesTours(id: SeriesFilter) {
  runGuarded(() => {
    resetEditor()
    void router.push({ query: { ...route.query, section: 'tours', series_id: id, tour_id: undefined } })
  })
}

function clearSeriesFilter() {
  runGuarded(() => {
    resetEditor()
    void router.push({ query: { ...route.query, section: 'tours', series_id: undefined } })
  })
}

async function loadSelectedSeries() {
  const version = ++seriesRequestVersion
  const id = selectedSeriesId.value
  if (typeof id !== 'number') return
  try {
    const series = await browseApi.value.getSeries(id)
    if (version === seriesRequestVersion) selectedSeriesName.value = series.name
  } catch {
    if (version === seriesRequestVersion) selectedSeriesName.value = null
  }
}

function openSongEvents(song: PublicSongDTO) {
  runGuarded(() => {
    resetEditor()
    void router.push({ query: { ...route.query, section: 'events', song_id: song.id, tour_id: undefined, series_id: undefined } })
  })
}

function clearEventFilters() {
  runGuarded(() => {
    resetEditor()
    void router.push({ query: { ...route.query, section: 'events', tour_id: undefined, song_id: undefined } })
  })
}

async function loadSelectedSong() {
  const version = ++songRequestVersion
  const id = selectedSongId.value
  if (!id) return
  try {
    const song = await browseApi.value.getSong(id)
    if (version === songRequestVersion) selectedSongName.value = song.title
  } catch {
    if (version === songRequestVersion) selectedSongName.value = null
  }
}

async function loadSelectedTour() {
  const version = ++tourRequestVersion
  const tourId = selectedTourId.value
  if (!tourId) { selectedTourName.value = null; return }
  try {
    const tour = await browseApi.value.getTour(tourId)
    if (version === tourRequestVersion && selectedTourId.value === tourId) selectedTourName.value = tour.name
  } catch {
    if (version === tourRequestVersion && selectedTourId.value === tourId) selectedTourName.value = null
  }
}

function runGuarded(action: () => void) {
  if (!dirty.value) { action(); return }
  pendingAction.value = action
  discardOpen.value = true
}
function cancelDiscard() { discardOpen.value = false; pendingAction.value = null; pendingRoute.value = null }
function confirmDiscard() {
  discardOpen.value = false
  dirty.value = false
  const action = pendingAction.value
  const target = pendingRoute.value
  pendingAction.value = null
  pendingRoute.value = null
  if (action) action()
  else if (target) void navigateTo(target)
}

function handleReferenceSaved(record: ReferenceRecord) {
  if (!canMaintain.value) return
  successMessage.value = `${currentConfig.value.singular}已保存`
  successOpen.value = true
  dirty.value = false
  if (section.value === 'tours') editingRecord.value = record
  else if (section.value !== 'songs') {
    editorOpen.value = false
    editingRecord.value = null
  }
  copyingRecord.value = null
  void loadItems(pagination.value.page)
}
function handleMediaSaved() {
  if (!canMaintain.value) return
  const created = editingRecord.value === null
  resetEditor()
  successMessage.value = '媒体已保存'
  successOpen.value = true
  void loadItems(created ? 0 : pagination.value.page)
}
function handleEventSaved(record: EventDTO) {
  if (!canMaintain.value) return
  const copied = copyingRecord.value !== null
  copyingRecord.value = null
  editingRecord.value = record
  dirty.value = false
  successMessage.value = copied ? '场次副本已创建' : '演出资料已保存'
  successOpen.value = true
  void loadItems(pagination.value.page)
}

function openDelete(item: KnowledgeRecord) { if (!canMaintain.value) return; deletingItem.value = item; deleteError.value = null; deleteOpen.value = true }
function closeDelete() { if (deleting.value) return; deleteOpen.value = false; deletingItem.value = null; deleteError.value = null }
async function confirmDelete() {
  const item = deletingItem.value
  if (!canMaintain.value || !item || deleting.value) return
  deleting.value = true
  deleteError.value = null
  try {
    if (section.value === 'series') await concertAdminApi.deleteSeries(item.id)
    else if (section.value === 'events') await concertAdminApi.deleteEvent(item.id)
    else if (section.value === 'tours') await concertAdminApi.deleteTour(item.id)
    else if (section.value === 'venues') await concertAdminApi.deleteVenue(item.id)
    else if (section.value === 'songs') await concertAdminApi.deleteSong(item.id)
    else if (section.value === 'media') await concertAdminApi.deleteMedia(item.id)
    else await concertAdminApi.deleteSource(item.id)
  } catch (caught) {
    deleteError.value = isApiError(caught) ? caught.message : '删除失败，请稍后重试。'
    return
  } finally {
    deleting.value = false
    if (!canMaintain.value) closeDelete()
  }
  if (!canMaintain.value) return
  closeDelete()
  successMessage.value = `${currentConfig.value.singular}已删除`
  successOpen.value = true
  await loadItems(items.value.length === 1 && pagination.value.page > 0 ? pagination.value.page - 1 : pagination.value.page)
}

function isEditableRecord(item: KnowledgeRecord): item is EditableRecord { return 'created_at' in item || 'event_name' in item }

function primaryText(item: KnowledgeRecord): string {
  if ('event_name' in item) return item.title
  if ('official_name' in item) return item.official_name
  if ('name' in item) return item.name
  if ('producer' in item) return item.title
  if ('url' in item) return item.title || item.publisher || item.url
  return '未命名资料'
}
function isTour(item: KnowledgeRecord): item is PublicTourDTO { return section.value === 'tours' && 'organizer' in item }
function isEvent(item: KnowledgeRecord): item is PublicEventDTO { return section.value === 'events' && 'official_name' in item }
function itemSlug(item: KnowledgeRecord): string { return 'slug' in item ? item.slug : `ID ${item.id}` }
function secondaryText(item: KnowledgeRecord): string {
  if ('official_name' in item) return [formatDate(item.local_date), item.city].filter(Boolean).join(' · ')
  if ('timezone' in item) return `${item.city}${item.prefecture ? ` · ${item.prefecture}` : ''} · ${item.timezone}`
  if ('url' in item) return [item.publisher, item.url].filter(Boolean).join(' · ')
  return '—'
}
function vocalistColors(item: KnowledgeRecord): VocalistColor[] {
  if (!('producer' in item) || !item.singer?.trim()) return ['other']
  const colors = item.singer
    .split(/[、,，/]+/)
    .map(singer => vocalistColorMap[singer.trim()] ?? 'other')
  return [...new Set(colors)]
}
function vocalistColorLabel(item: KnowledgeRecord): string {
  return 'producer' in item && item.singer?.trim() ? `歌手颜色：${item.singer}` : '歌手颜色：其他或未设置'
}
function statusText(item: PublicEventDTO | PublicTourDTO | PublicSourceDTO): string {
  if ('event_type' in item) return `${eventTypeLabels[item.event_type]} · ${eventStatusLabels[item.status]}`
  if ('organizer' in item) return tourStatusLabels[item.status]
  return `${sourceTypeLabels[item.source_type]} · ${sourceReliabilityLabels[item.reliability]}`
}
function statusColor(item: KnowledgeRecord): string | undefined {
  if ('confidence' in item && item.confidence === 'conflicting') return 'error'
  if ('status' in item && item.status === 'cancelled') return 'error'
  if ('status' in item && item.status === 'completed') return 'success'
  return undefined
}
function parseSection(value: unknown): ConcertResource {
  const candidate = Array.isArray(value) ? value[0] : value
  return sections.some(item => item.value === candidate) ? candidate as ConcertResource : 'series'
}
function parseSeriesFilter(value: unknown): SeriesFilter | null {
  const candidate = Array.isArray(value) ? value[0] : value
  return candidate === 'unassigned' ? candidate : parseConcertId(candidate)
}

function parseConcertId(value: unknown): number | null {
  const candidate = Array.isArray(value) ? value[0] : value
  const parsed = typeof candidate === 'string' && /^\d+$/.test(candidate) ? Number(candidate) : NaN
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 4294967295 ? parsed : null
}
function beforeUnload(event: BeforeUnloadEvent) { if (!dirty.value) return; event.preventDefault(); event.returnValue = '' }
</script>

<style scoped>
.knowledge-page { padding-block: 48px 88px; }
.knowledge-shell { width: 100%; }
.knowledge-heading { margin-bottom: 26px; display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.knowledge-heading h1 { margin: 6px 0 8px; font-size: clamp(2rem, 5vw, 3.3rem); letter-spacing: -.05em; }
.knowledge-heading h1 span { color: #39c5bb; }
.knowledge-heading-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.knowledge-card { overflow: hidden; border: 1px solid var(--site-border); }
.knowledge-tabs { border-bottom: 1px solid var(--site-border); }
.tour-context { margin: 16px 20px 0; }
.tour-context :deep(.v-alert__prepend),
.tour-context :deep(.v-alert__append) { align-self: center; }
.series-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(12px, 2vw, 20px);
  padding: clamp(14px, 2.5vw, 28px);
  background: color-mix(in srgb, var(--site-soft) 40%, rgb(var(--v-theme-surface)));
}
@media (min-width: 560px) {
  .series-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 900px) {
  .series-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.series-card {
  display: flex;
  flex-direction: column;
  background: rgb(var(--v-theme-surface));
  border: 1px solid var(--site-border);
  border-radius: 16px;
  transition: border-color var(--site-transition), box-shadow var(--site-transition);
}
.series-card:hover, .series-card:focus-within {
  border-color: #39c5bb;
  box-shadow: 0 6px 18px rgb(24 59 56 / 9%);
}
.series-card-link { display: block; flex: 1; color: inherit; text-decoration: none; }
.series-card-link:focus-visible { outline: 2px solid var(--site-accent); outline-offset: -3px; border-radius: 14px; }
.series-cover {
  aspect-ratio: 9 / 4;
  background-color: #173b3a;
  background-image: url('/concerts/series-covers.jpg');
  background-position: left top;
  background-size: 200% 300%;
}
.series-cover img { display: block; width: 100%; height: 100%; object-fit: contain; background: var(--site-soft); }
.series-card-other .series-cover { background-image: none; }
.series-card-copy { position: relative; padding: 17px 45px 17px 17px; }
.series-count { margin: 6px 0 0; color: var(--site-muted); font-size: .84rem; font-variant-numeric: tabular-nums; }
.series-arrow { position: absolute; inset-inline-end: 16px; top: 18px; color: var(--site-accent); }
.series-card h2 { margin: 0; font-size: 1.15rem; line-height: 1.35; overflow-wrap: anywhere; }
.series-description { margin: 8px 0 0; color: var(--site-muted); font-size: .88rem; white-space: pre-line; overflow-wrap: anywhere; }
.series-card-actions { display: flex; justify-content: flex-end; gap: 4px; padding: 4px 10px; border-top: 1px solid var(--site-border); }
.knowledge-toolbar { padding: 18px 20px; display: grid; grid-template-columns: minmax(240px, 1fr) minmax(150px, 240px) auto auto; gap: 12px; align-items: center; }
.media-toolbar { grid-template-columns: minmax(220px, 1.5fr) minmax(150px, 1fr) repeat(2, minmax(100px, .7fr)) auto auto; }
.knowledge-alert { margin: 0 20px 18px; }
.knowledge-state { min-height: 300px; padding: 44px 24px; display: flex; align-items: center; justify-content: center; text-align: left; gap: 18px; }
.knowledge-state h2 { margin: 0 0 6px; }
.knowledge-state-icon { width: 58px; height: 58px; border-radius: 18px; display: grid; place-items: center; color: #183b38; background: rgb(57 197 187 / 22%); }
.knowledge-table-wrap { overflow-x: auto; }
.knowledge-table { min-width: 820px; }
.knowledge-table th { white-space: nowrap; color: var(--site-muted); font-size: .76rem; text-transform: uppercase; letter-spacing: .07em; }
.knowledge-table tbody td { vertical-align: middle; }
.vocalist-column { width: 28px; min-width: 28px; padding: 0 0 0 12px !important; }
.vocalist-marker { width: 8px; height: 38px; overflow: hidden; display: flex; flex-direction: column; border-radius: 999px; box-shadow: 0 0 0 1px rgb(24 59 56 / 8%); }
.vocalist-marker-segment { min-height: 4px; flex: 1; }
.primary-cell { min-width: 210px; display: flex; align-items: center; gap: 8px; }
.primary-cell-text { display: grid; gap: 3px; }
.primary-cell-text > span { color: var(--site-muted); font-size: .75rem; }
.primary-cell:has(> .primary-cell-status) { padding-block: 6px; }
.primary-cell-status { flex: 0 0 auto; }
.tour-name-link { width: fit-content; color: inherit; font-weight: 700; text-decoration: none; text-underline-offset: 3px; }
.tour-name-link:hover, .tour-name-link:focus-visible { color: rgb(var(--v-theme-secondary)); text-decoration: underline; }
.event-name-link { width: fit-content; padding: 0; border: 0; color: inherit; background: transparent; font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.event-name-link:hover, .event-name-link:focus-visible { color: rgb(var(--v-theme-secondary)); text-decoration: underline; }
.setlist-drawer :deep(.v-navigation-drawer__content) { overflow-y: auto; }
.setlist-drawer.v-navigation-drawer { transition: transform 240ms cubic-bezier(.4, 0, .2, 1) !important; }
.setlist-drawer-header { padding: 24px 26px 18px; display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--site-border); }
.setlist-drawer-header > div { flex: 1; min-width: 0; }
.setlist-heading { display: flex; align-items: center; gap: 4px; }
.setlist-heading .v-btn { flex: none; }
.setlist-controls { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.setlist-controls :deep(.v-input) { flex: 0 0 auto; }
.setlist-drawer-header h2 { margin: 6px 0; font-size: 1.35rem; }
.setlist-alert { margin: 18px 20px; }
.setlist-state { min-height: 180px; padding: 32px 24px; display: flex; align-items: center; justify-content: center; gap: 12px; color: var(--site-muted); text-align: center; }
.setlist-list { padding: 12px 16px; }
.setlist-item { border-bottom: 1px solid var(--site-border); }
.setlist-position-wrap { position: relative; width: 30px; height: 30px; margin-right: 12px; }
.setlist-position { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 9px; color: #183b38; background: rgb(57 197 187 / 22%); font-size: .8rem; font-weight: 800; }
.setlist-tape-mark { position: absolute; top: -9px; right: -10px; z-index: 1; width: 20px; height: 20px; display: grid; place-items: center; border: 2px solid rgb(var(--v-theme-surface)); border-radius: 999px; background: #fff4d6; box-shadow: 0 2px 5px rgb(34 56 53 / 18%); font-size: 12px; line-height: 1; }
.setlist-meta, .setlist-details { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.setlist-details { margin-top: 3px; }
.setlist-version { color: var(--site-muted); font-weight: 500; }
.setlist-vocalist-marker { width: 8px; height: 30px; margin-right: 10px; overflow: hidden; display: inline-flex; flex-direction: column; border-radius: 999px; }
.setlist-vocalist-segment { min-height: 3px; flex: 1; }
@media (prefers-reduced-motion: reduce) {
  .setlist-drawer.v-navigation-drawer { transition-duration: 240ms !important; }
}
.actions-column { width: 152px; white-space: nowrap; text-align: right !important; }
.knowledge-pagination { padding: 16px 20px; border-top: 1px solid var(--site-border); display: flex; align-items: center; justify-content: space-between; gap: 16px; color: var(--site-muted); font-size: .85rem; }
.knowledge-drawer :deep(.v-navigation-drawer__content) { overflow-y: auto; }
.knowledge-drawer.v-navigation-drawer { transition: transform 240ms cubic-bezier(.4, 0, .2, 1) !important; }
@media (max-width: 760px) { .knowledge-page { padding-block: 34px 64px; } .knowledge-heading { align-items: flex-start; flex-direction: column; } .knowledge-heading-actions { width: 100%; flex-direction: column-reverse; } .knowledge-heading-actions .v-btn { width: 100%; } .knowledge-toolbar { grid-template-columns: 1fr auto; } .knowledge-toolbar > :first-child { grid-column: 1 / -1; } .knowledge-pagination { align-items: flex-start; flex-direction: column; } }
@media (max-width: 900px) { .media-toolbar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; } .media-toolbar > :first-child { grid-column: 1 / -1; } }
</style>
