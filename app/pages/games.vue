<template>
  <div class="site-container games-page">
    <h1>关注游戏</h1>
    <ul v-if="ready && summary" class="game-summary" aria-label="游戏汇总">
      <li>已通关 <strong>{{ summary.completedCount }}</strong></li>
      <li>已购买 <strong>{{ summary.purchasedCount }}</strong></li>
      <li>总花费 <strong>¥{{ formattedTotalSpent }}</strong></li>
    </ul>

    <div v-if="showInitialSkeleton" role="status" aria-label="正在加载游戏记录">
      <div aria-hidden="true">
        <div class="game-summary">
          <span v-for="slot in 3" :key="slot" class="game-skeleton game-skeleton-summary" />
        </div>
        <div class="game-filters">
          <div class="game-skeleton game-skeleton-search" />
          <div class="game-skeleton game-skeleton-filters" />
        </div>
        <div class="game-section">
          <div class="game-skeleton game-skeleton-heading" />
          <ul class="poster-wall">
            <li v-for="slot in 5" :key="slot" class="poster-card">
              <div class="poster-art game-skeleton" />
            </li>
          </ul>
        </div>
      </div>
    </div>
    <v-card v-else-if="!ready" class="pa-5" variant="outlined">
      <h2>请先登录</h2>
      <v-btn class="mt-4" to="/login" color="primary">前往登录</v-btn>
    </v-card>

    <template v-else>
      <div class="game-filters" role="group" aria-label="筛选游戏">
        <v-text-field
          :model-value="titleFilter"
          label="搜索游戏标题"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          maxlength="255"
          hide-details
          clearable
          @update:model-value="updateTitleFilter"
        />
        <div class="game-filter-statuses" role="group" aria-label="游戏状态">
          <button
            v-for="option in filterStatuses"
            :key="option.value"
            type="button"
            :aria-pressed="statusFilter === option.value"
            @click="toggleStatusFilter(option.value)"
          >
            <v-icon :icon="option.icon" size="16" aria-hidden="true" />
            <span>{{ option.title }}</span>
          </button>
        </div>
      </div>
      <nav v-if="yearIndex.length" class="game-year-nav" aria-label="按发售年份跳转" :aria-busy="jumping">
        <ul class="game-year-rail">
          <li v-for="anchor in yearIndex" :key="yearKey(anchor.year)">
            <button
              type="button"
              :aria-current="activeYear === yearKey(anchor.year) ? 'location' : undefined"
              :disabled="listLoading || jumping"
              @click="jumpToYear(anchor)"
            ><span>{{ yearTitle(anchor.year) }}</span></button>
          </li>
        </ul>
        <div class="game-year-picker">
          <select
            class="game-year-select"
            aria-label="按发售年份跳转"
            :value="activeYear"
            :disabled="listLoading || jumping"
            @change="selectYear"
          >
            <option value="" disabled>年份</option>
            <option v-for="anchor in yearIndex" :key="yearKey(anchor.year)" :value="yearKey(anchor.year)">
              {{ yearTitle(anchor.year) }}
            </option>
          </select>
          <v-icon icon="mdi-chevron-down" size="16" aria-hidden="true" />
        </div>
      </nav>
      <section ref="gameSection" class="game-section" aria-label="游戏记录" :aria-busy="listLoading || jumping">
        <div v-if="!listLoading && !listError && !records.length" class="empty-records">
          <p role="status">{{ hasFilters ? '没有符合条件的游戏' : '还没有游戏记录。' }}</p>
          <v-btn v-if="hasFilters" variant="text" @click="clearFilters">清除筛选</v-btn>
        </div>
        <section v-for="group in releaseGroups" :key="group.key" class="game-release-group" :aria-labelledby="`game-release-${group.key}`">
          <h2 :id="`game-release-${group.key}`" class="game-release-title" :data-release-year="group.key.split('-')[0]" tabindex="-1">{{ group.title }}</h2>
          <ul class="poster-wall" :aria-labelledby="`game-release-${group.key}`">
            <li v-for="{ game, status } in group.entries" :key="game.catalogId" class="poster-card">
              <div class="poster-art">
                <v-img v-if="game.coverUrl" class="poster-image" :src="game.coverUrl" alt="" cover>
                  <template #error><v-icon class="poster-placeholder" icon="mdi-gamepad-variant-outline" aria-hidden="true" /></template>
                </v-img>
                <v-icon v-else class="poster-placeholder" icon="mdi-gamepad-variant-outline" aria-hidden="true" />
                <span v-if="status" class="poster-status" :data-status="status.kind" role="img" :aria-label="status.label" :title="status.label">
                  <v-icon :icon="status.icon" size="16" aria-hidden="true" />
                </span>
                <div class="poster-caption">
                  <h3 class="poster-title" :title="game.name">{{ game.name }}</h3>
                  <p v-if="releaseLabel(game)" class="poster-release">{{ releaseLabel(game) }}</p>
                </div>
                <v-btn
                  type="button"
                  class="poster-trigger"
                  variant="text"
                  width="100%"
                  height="100%"
                  :aria-label="`编辑 ${game.name}`"
                  aria-haspopup="dialog"
                  @click="openEditor(game, game)"
                />
              </div>
            </li>
          </ul>
        </section>
        <v-progress-linear v-if="jumping || (listLoading && (!records.length || nextOffset > 0))" class="mt-4" indeterminate aria-label="正在加载游戏记录" />
        <v-alert v-else-if="listError" class="mt-4" type="error" variant="tonal">
          {{ listError }}
          <v-btn variant="text" @click="retryList">重试</v-btn>
        </v-alert>
        <div v-else-if="!listLoading && hasMore && records.length" ref="loadMoreTarget" class="game-load-more">
          <v-btn variant="tonal" @click="loadList()">加载更多</v-btn>
        </div>
      </section>

      <v-dialog :model-value="searchOpen" scrollable max-width="640" aria-labelledby="directory-title" @update:model-value="setSearchOpen">
        <template #activator="{ props: activatorProps }">
          <v-btn
            v-bind="activatorProps"
            class="game-add"
            icon="mdi-plus"
            size="56"
            rounded="circle"
            color="primary"
            elevation="6"
            aria-label="添加游戏"
            title="添加游戏"
          />
        </template>
        <v-card>
          <div class="game-search-header">
            <h2 id="directory-title">搜索游戏</h2>
            <v-btn icon="mdi-close" variant="text" aria-label="关闭游戏搜索" @click="setSearchOpen(false)" />
          </div>
          <v-form class="game-search" @submit.prevent="search">
            <v-text-field v-model="query" label="游戏名称" variant="outlined" density="comfortable" hide-details maxlength="100" autofocus />
            <v-btn type="submit" color="primary" :disabled="!query.trim()" :loading="searchLoading">搜索</v-btn>
          </v-form>
          <v-card-text v-if="searched" class="game-search-results" :aria-busy="searchLoading">
            <v-progress-linear v-if="searchLoading" indeterminate aria-label="正在搜索游戏" />
            <v-alert v-else-if="searchError" type="error" variant="tonal">
              {{ searchError }}
              <v-btn variant="text" @click="search">重试</v-btn>
            </v-alert>
            <p v-else-if="!candidates.length" role="status">没有找到匹配的游戏。</p>
            <v-list v-else class="game-list" aria-label="游戏搜索结果" lines="two">
              <v-list-item v-for="game in candidates" :key="game.catalogId" :title="game.name">
                <template #prepend>
                  <v-avatar class="game-cover" size="48" rounded="sm" color="surface-variant">
                    <v-img v-if="game.coverUrl" :src="game.coverUrl" alt="" cover>
                      <template #error><v-icon icon="mdi-gamepad-variant-outline" /></template>
                    </v-img>
                    <v-icon v-else icon="mdi-gamepad-variant-outline" />
                  </v-avatar>
                </template>
                <template #subtitle>{{ [game.originalName, releaseLabel(game), ...game.platforms].filter(Boolean).join(' · ') }}</template>
                <template #append>
                  <v-btn variant="text" :aria-label="`${game.record ? '管理' : '添加'} ${game.name}`" @click="openEditor(game, game.record)">
                    {{ game.record ? '管理' : '添加' }}
                  </v-btn>
                </template>
              </v-list-item>
            </v-list>
          </v-card-text>
          <p class="game-source">游戏资料来源 <a href="https://bgm.tv/" target="_blank" rel="noopener noreferrer">Bangumi 番组计划</a></p>
        </v-card>
      </v-dialog>

      <v-dialog :model-value="!!editor" :persistent="saving" max-width="520" aria-labelledby="game-editor-title" @update:model-value="closeEditor">
        <v-card v-if="editor" class="game-editor">
          <v-form class="editor-form" @submit.prevent="save">
            <header class="editor-header">
              <div class="editor-cover" aria-hidden="true">
                <v-img v-if="editor.game.coverUrl" class="poster-image" :src="editor.game.coverUrl" alt="" cover>
                  <template #error><v-icon class="editor-cover-placeholder" icon="mdi-gamepad-variant-outline" /></template>
                </v-img>
                <v-icon v-else class="editor-cover-placeholder" icon="mdi-gamepad-variant-outline" />
              </div>
              <div class="editor-heading">
                <h2 id="game-editor-title">{{ editor.game.name }}</h2>
                <p v-if="releaseLabel(editor.game)">{{ releaseLabel(editor.game) }}</p>
              </div>
            </header>
            <div class="editor-body">
              <v-alert v-if="editorError" type="error" variant="tonal">{{ editorError }}</v-alert>
              <div class="editor-flags" role="group" aria-label="游戏记录状态">
                <v-btn
                  type="button"
                  class="editor-follow"
                  :variant="draft.following ? 'tonal' : 'outlined'"
                  :color="draft.following ? 'primary' : undefined"
                  :prepend-icon="draft.following ? 'mdi-heart' : 'mdi-heart-outline'"
                  :aria-pressed="draft.following"
                  :disabled="saving"
                  @click="draft.following = !draft.following"
                >关注</v-btn>
                <v-btn
                  type="button"
                  :variant="draft.purchased ? 'tonal' : 'outlined'"
                  :color="draft.purchased ? 'primary' : undefined"
                  :prepend-icon="draft.purchased ? 'mdi-check' : 'mdi-shopping-outline'"
                  :aria-pressed="draft.purchased"
                  :disabled="saving"
                  @click="togglePurchase"
                >已购买</v-btn>
              </div>
              <div v-if="draft.purchased" class="game-date-fields">
                <v-text-field v-model="draft.purchasedOn" type="date" label="购买日期（选填）" clearable persistent-placeholder variant="outlined" density="comfortable" hide-details :disabled="saving" />
                <v-text-field v-model="draft.amount" inputmode="decimal" label="金额（人民币，选填）" variant="outlined" density="comfortable" hide-details :disabled="saving" />
              </div>
              <div class="editor-progress">
                <p id="game-progress-label" class="editor-progress-label">游玩状态</p>
                <v-btn-toggle
                  :model-value="draft.status"
                  class="editor-progress-options"
                  mandatory
                  variant="text"
                  role="group"
                  aria-labelledby="game-progress-label"
                  :disabled="saving"
                  @update:model-value="setPlayStatus"
                >
                  <v-btn
                    v-for="option in statusOptions"
                    :key="option.value"
                    :value="option.value"
                    :aria-pressed="draft.status === option.value"
                    type="button"
                  >{{ option.title }}</v-btn>
                </v-btn-toggle>
              </div>
              <div v-if="draft.status !== 'none'" class="game-date-fields">
                <v-text-field v-model="draft.startedOn" type="date" label="开始日期（选填）" clearable persistent-placeholder variant="outlined" density="comfortable" hide-details :disabled="saving" />
                <v-text-field v-if="draft.status === 'completed'" v-model="draft.completedOn" type="date" label="通关日期（选填）" clearable persistent-placeholder variant="outlined" density="comfortable" hide-details :disabled="saving" />
              </div>
            </div>
            <footer class="editor-actions">
              <v-btn variant="text" :disabled="saving" @click="closeEditor(false)">取消</v-btn>
              <v-btn type="submit" color="primary" variant="flat" min-width="88" :loading="saving" :disabled="!hasChanges">保存</v-btn>
            </footer>
          </v-form>
        </v-card>
      </v-dialog>
    </template>
  </div>
</template>

<script setup lang="ts">
import { isApiError } from '@/api/http'
import { useGamesApi, type GameCandidate, type GameCollectionSummary, type GameFilterStatus, type GameRecord, type GameSummary, type GameUpdate, type GameYearAnchor, type PlayStatus } from '@/api/games'
import { useAppStore } from '@/stores/app'
import { localDate } from '@/utils/calendar'

useHead({ title: '我的游戏' })

const appStore = useAppStore()
const ready = computed(() => appStore.authInitialized && appStore.isLoggedIn)
const api = useGamesApi((status, token) => {
  if (status === 401 && token === appStore.token) appStore.clearAuth()
})

const searchOpen = ref(false)
const query = ref('')
const searched = ref(false)
const searchLoading = ref(false)
const searchError = ref('')
const candidates = shallowRef<GameCandidate[]>([])
const pageSize = 20
const titleFilter = ref('')
const statusFilter = ref<GameFilterStatus>()
const hasFilters = computed(() => Boolean(titleFilter.value.trim() || statusFilter.value))
const filterStatuses: { title: string; value: GameFilterStatus; icon: string }[] = [
  { title: '未购买', value: 'unpurchased', icon: 'mdi-cart-outline' },
  { title: '未游玩', value: 'unplayed', icon: 'mdi-shopping-outline' },
  { title: '游玩中', value: 'playing', icon: 'mdi-gamepad-variant-outline' },
  { title: '已通关', value: 'completed', icon: 'mdi-check' },
]
const listYear = ref<number | null>(null)
const records = shallowRef<GameRecord[]>([])
const yearIndex = shallowRef<GameYearAnchor[]>([])
const activeYear = ref('')
const gameSection = ref<HTMLElement | null>(null)
const jumpTarget = shallowRef<GameYearAnchor>()
const jumping = ref(false)
const summary = shallowRef<GameCollectionSummary>()
const formattedTotalSpent = computed(() => summary.value?.totalSpentCny.replace(/\B(?=(\d{3})+\.)/g, ','))
const listLoading = ref(false)
const initialListSettled = ref(false)
const showInitialSkeleton = computed(() => !appStore.authInitialized || (ready.value && !initialListSettled.value))
const listError = ref('')
const hasMore = ref(true)
const loadMoreTarget = ref<HTMLElement | null>(null)
const editor = shallowRef<{ game: GameSummary; record: GameRecord | null } | null>(null)
const editorError = ref('')
const saving = ref(false)
const draft = reactive({ following: false, purchased: false, purchasedOn: '', amount: '', status: 'none' as PlayStatus | 'none', startedOn: '', completedOn: '' })

const statusOptions = [
  { title: '未记录', value: 'none' },
  { title: '游玩中', value: 'playing' },
  { title: '已通关', value: 'completed' },
]
let searchRequest: AbortController | undefined
let listRequest: AbortController | undefined
let filterTimer: ReturnType<typeof setTimeout> | undefined
let nextOffset = 0
let session = 0

function errorMessage(error: unknown, fallback: string) {
  return isApiError(error) ? error.message : fallback
}

async function search() {
  if (!ready.value || !query.value.trim()) return
  searchRequest?.abort()
  const request = new AbortController()
  searchRequest = request
  searchLoading.value = true
  searchError.value = ''
  searched.value = true
  try {
    const results = await api.search(query.value.trim(), request.signal)
    if (!request.signal.aborted) candidates.value = results
  } catch (error) {
    if (!request.signal.aborted) searchError.value = errorMessage(error, '搜索失败，请重试。')
  } finally {
    if (!request.signal.aborted) searchLoading.value = false
  }
}

function updateTitleFilter(value: string | null) {
  const previous = titleFilter.value.trim()
  titleFilter.value = value ?? ''
  if (titleFilter.value.trim() === previous) return
  clearTimeout(filterTimer)
  listRequest?.abort()
  resetYearNavigation()
  nextOffset = 0
  listLoading.value = true
  listError.value = ''
  filterTimer = setTimeout(() => void loadList(true), 300)
}

function toggleStatusFilter(status: GameFilterStatus) {
  statusFilter.value = statusFilter.value === status ? undefined : status
  void loadList(true)
}

function clearFilters() {
  titleFilter.value = ''
  statusFilter.value = undefined
  void loadList(true)
}

async function loadList(reset = false, limit = pageSize) {
  if (!ready.value || (!reset && (listLoading.value || !hasMore.value))) return
  listRequest?.abort()
  const request = new AbortController()
  listRequest = request
  if (reset) {
    clearTimeout(filterTimer)
    resetYearNavigation()
    nextOffset = 0
    listYear.value = null
    hasMore.value = true
  }
  const currentYear = listYear.value ??= new Date().getFullYear()
  const loaded = new Map(nextOffset === 0 ? [] : records.value.map(game => [game.catalogId, game] as const))
  listLoading.value = true
  listError.value = ''
  try {
    const filters = { q: titleFilter.value.trim() || undefined, status: statusFilter.value }
    const result = await api.list(limit, nextOffset, currentYear, filters, request.signal)
    if (request.signal.aborted) return
    if (result.offset === 0) {
      summary.value = result.summary
      yearIndex.value = result.yearIndex ?? []
    }
    for (const game of result.items) loaded.set(game.catalogId, game)
    records.value = [...loaded.values()]
    nextOffset = result.offset + result.items.length
    hasMore.value = result.hasMore && result.items.length > 0
  } catch (error) {
    if (!request.signal.aborted) listError.value = errorMessage(error, '无法加载游戏记录。')
  } finally {
    if (!request.signal.aborted) {
      initialListSettled.value = true
      listLoading.value = false
    }
  }
}

watch(loadMoreTarget, (target, _, onCleanup) => {
  if (!target || jumping.value || typeof IntersectionObserver === 'undefined') return
  const observer = new IntersectionObserver((entries) => {
    if (!jumping.value && loadMoreTarget.value === target && entries.some(entry => entry.isIntersecting)) void loadList()
  }, { rootMargin: '0px 0px 240px' })
  observer.observe(target)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

function yearKey(year: number | null) {
  return year === null ? 'unknown' : String(year)
}

function yearTitle(year: number | null) {
  return year === null ? '发售日期待补全' : `${year} 年`
}

function resetYearNavigation() {
  yearIndex.value = []
  activeYear.value = ''
  jumpTarget.value = undefined
  jumping.value = false
}

function updateActiveYear() {
  if (jumping.value || !yearIndex.value.length) return
  const focusedHeading = document.activeElement
  const viewportHeight = document.documentElement.clientHeight
  const atBottom = window.scrollY + viewportHeight >= (document.scrollingElement?.scrollHeight ?? Infinity) - 1
  if (atBottom && focusedHeading instanceof HTMLElement && gameSection.value?.contains(focusedHeading)) {
    const year = focusedHeading.dataset.releaseYear
    const top = focusedHeading.getBoundingClientRect().top
    if (year && top >= 0 && top < viewportHeight) {
      activeYear.value = year
      return
    }
  }
  let year = yearKey(yearIndex.value[0]!.year)
  for (const heading of gameSection.value?.querySelectorAll<HTMLElement>('[data-release-year]') ?? []) {
    if (heading.getBoundingClientRect().top > Number.parseFloat(getComputedStyle(heading).scrollMarginTop) + 1) break
    year = heading.dataset.releaseYear ?? year
  }
  activeYear.value = year
}

function selectYear(event: Event) {
  const select = event.target
  if (!(select instanceof HTMLSelectElement)) return
  const key = select.value
  const anchor = yearIndex.value.find(entry => yearKey(entry.year) === key)
  select.value = activeYear.value
  if (anchor) void jumpToYear(anchor)
}

async function jumpToYear(anchor: GameYearAnchor) {
  if (listLoading.value || jumping.value) return
  jumpTarget.value = anchor
  jumping.value = true
  listError.value = ''
  const key = yearKey(anchor.year)
  const findHeading = () => gameSection.value?.querySelector<HTMLElement>(`[data-release-year="${key}"]`)
  try {
    let heading = findHeading()
    while (!heading && hasMore.value) {
      await loadList(false, Math.min(100, Math.max(pageSize, anchor.offset - nextOffset + 1)))
      if (jumpTarget.value !== anchor || listError.value) return
      await nextTick()
      if (jumpTarget.value !== anchor) return
      heading = findHeading()
    }
    jumpTarget.value = undefined
    if (!heading) {
      listError.value = '找不到该年份的游戏，请重新加载列表。'
      return
    }
    heading.focus({ preventScroll: true })
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'instant' : 'smooth' })
    activeYear.value = key
  } finally {
    if (!jumpTarget.value || jumpTarget.value === anchor) jumping.value = false
  }
}

function retryList() {
  if (jumpTarget.value) void jumpToYear(jumpTarget.value)
  else void loadList(!hasMore.value)
}

watch([records, yearIndex], updateActiveYear, { flush: 'post' })
onMounted(() => {
  window.addEventListener('scroll', updateActiveYear, { passive: true })
  window.addEventListener('resize', updateActiveYear)
})

function releaseLabel(game: GameSummary) {
  if (game.releasedOn) return game.releasedOn
  return game.releaseYear ? String(game.releaseYear) : null
}

function posterStatus(game: GameRecord) {
  if (game.progress?.status === 'completed') return { kind: 'completed', label: '已通关', icon: 'mdi-check' }
  if (game.progress?.status === 'playing') return { kind: 'playing', label: '游玩中', icon: 'mdi-gamepad-variant-outline' }
  if (game.purchase) return { kind: 'purchased', label: '已购买', icon: 'mdi-shopping-outline' }
  if (game.following) return { kind: 'following', label: '已关注', icon: 'mdi-heart' }
  return null
}

function releaseGroup(game: GameRecord, currentYear: number) {
  const year = game.releasedOn ? Number(game.releasedOn.slice(0, 4)) : game.releaseYear
  if (!year) return { key: 'unknown', title: '发售日期待补全' }
  if (year <= currentYear) return { key: String(year), title: `${year} 年` }
  const month = game.releasedOn?.slice(5, 7)
  return month
    ? { key: `${year}-${month}`, title: `${year} 年 ${Number(month)} 月` }
    : { key: `${year}-undated`, title: `${year} 年 · 月份待定` }
}

const releaseGroups = computed(() => {
  if (listYear.value === null) return []
  type ReleaseGroup = { key: string; title: string; entries: { game: GameRecord; status: ReturnType<typeof posterStatus> }[] }
  const groups = new Map<string, ReleaseGroup>()
  for (const game of records.value) {
    const { key, title } = releaseGroup(game, listYear.value)
    let group = groups.get(key)
    if (!group) {
      group = { key, title, entries: [] }
      groups.set(key, group)
    }
    group.entries.push({ game, status: posterStatus(game) })
  }
  return [...groups.values()]
})

function openEditor(game: GameSummary, record: GameRecord | null) {
  Object.assign(draft, {
    following: record?.following ?? true,
    purchased: !!record?.purchase,
    purchasedOn: record?.purchase?.purchasedOn ?? '',
    amount: record?.purchase?.amount ?? '',
    status: record?.progress?.status ?? 'none',
    startedOn: record?.progress?.startedOn ?? '',
    completedOn: record?.progress?.completedOn ?? '',
  })
  editorError.value = ''
  editor.value = { game, record }
}

function closeEditor(open: boolean) {
  if (!open && !saving.value) editor.value = null
}

function setSearchOpen(open: boolean) {
  if (open === searchOpen.value) return
  searchOpen.value = open
  if (!open) void loadList(true)
}

function togglePurchase() {
  draft.purchased = !draft.purchased
  if (draft.purchased && !draft.purchasedOn) draft.purchasedOn = localDate()
}

function setPlayStatus(status: PlayStatus | 'none') {
  if (status === draft.status) return
  draft.status = status
  if (status === 'playing' && !draft.startedOn) draft.startedOn = localDate()
  if (status === 'completed' && !draft.completedOn) draft.completedOn = localDate()
}

const patch = computed<GameUpdate>(() => {
  const record = editor.value?.record
  const update: GameUpdate = {}
  const purchase = draft.purchased ? { purchasedOn: draft.purchasedOn || null, amount: draft.amount.trim() || null } : null
  const progress = draft.status === 'none' ? null : {
    status: draft.status,
    startedOn: draft.startedOn || null,
    completedOn: draft.status === 'completed' ? draft.completedOn || null : null,
  }
  if (draft.following !== (record?.following ?? false)) update.following = draft.following
  if (JSON.stringify(purchase) !== JSON.stringify(record?.purchase ?? null)) update.purchase = purchase
  if (JSON.stringify(progress) !== JSON.stringify(record?.progress ?? null)) update.progress = progress
  return update
})
const hasChanges = computed(() => Object.keys(patch.value).length > 0)

async function save() {
  if (!editor.value || !hasChanges.value || saving.value) return
  const { game } = editor.value
  const update = patch.value
  const currentSession = session
  const amount = update.purchase?.amount
  if (amount != null && !/^\d{1,10}(\.\d{1,2})?$/.test(amount)) {
    editorError.value = '金额须为非负数，最多两位小数。'
    return
  }
  const { startedOn, completedOn } = update.progress ?? {}
  if (startedOn && completedOn && completedOn < startedOn) {
    editorError.value = '通关日期不能早于开始日期。'
    return
  }

  saving.value = true
  editorError.value = ''
  try {
    const record = await api.save(game.catalogId, update)
    if (currentSession !== session) return
    candidates.value = candidates.value.map((candidate) => candidate.catalogId === game.catalogId ? { ...candidate, record } : candidate)
    editor.value = null
    appStore.setNotice('游戏记录已保存。')
    if (!searchOpen.value) void loadList(true)
  } catch (error) {
    if (currentSession === session) editorError.value = errorMessage(error, '无法保存游戏记录，请重试。')
  } finally {
    if (currentSession === session) saving.value = false
  }
}

watch([ready, () => appStore.token], () => {
  session++
  searchRequest?.abort()
  listRequest?.abort()
  candidates.value = []
  records.value = []
  resetYearNavigation()
  summary.value = undefined
  initialListSettled.value = false
  clearTimeout(filterTimer)
  titleFilter.value = ''
  statusFilter.value = undefined
  searchOpen.value = false
  searched.value = false
  searchLoading.value = false
  listLoading.value = false
  searchError.value = ''
  listError.value = ''
  hasMore.value = true
  nextOffset = 0
  listYear.value = null
  query.value = ''
  editor.value = null
  saving.value = false
  if (ready.value) void loadList()
}, { immediate: true })

onBeforeUnmount(() => {
  session++
  clearTimeout(filterTimer)
  searchRequest?.abort()
  listRequest?.abort()
  resetYearNavigation()
  window.removeEventListener('scroll', updateActiveYear)
  window.removeEventListener('resize', updateActiveYear)
})
</script>

<style scoped>
.games-page { max-width: 920px; padding-block: clamp(1.25rem, 4vw, 3rem) calc(5rem + env(safe-area-inset-bottom)); }
.games-page h1 { margin-bottom: 1rem; }
.game-summary {
  display: flex;
  flex-wrap: wrap;
  gap: .25rem 1rem;
  margin: -.5rem 0 0;
  padding: 0;
  list-style: none;
  font-size: .875rem;
  font-variant-numeric: tabular-nums;
}
.game-filters { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; margin-top: 1rem; }
.game-filters > .v-input { flex: 1 1 14rem; max-width: 24rem; }
.game-filter-statuses {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: .125rem;
  padding: .1875rem;
  border-radius: .75rem;
  background: rgba(var(--v-theme-on-surface), .07);
}
.game-filter-statuses button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .375rem;
  min-height: 36px;
  padding-inline: clamp(.375rem, 2vw, 1rem);
  border: 0;
  border-radius: .55rem;
  background: transparent;
  color: rgba(var(--v-theme-on-surface), .78);
  cursor: pointer;
  font-size: .875rem;
  font-weight: 550;
  white-space: nowrap;
}
.game-filter-statuses button:hover { background: rgba(var(--v-theme-on-surface), .08); }
.game-filter-statuses button[aria-pressed="true"] {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-weight: 700;
}
.game-filter-statuses button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -3px;
}
@media (max-width: 560px) {
  .game-filters > .v-input,
  .game-filter-statuses { flex: 1 1 100%; max-width: none; }
  .game-filter-statuses button { min-height: 42px; padding-inline: .375rem; }
}
.game-section { margin-top: 1.5rem; }
.game-skeleton {
  background: rgba(var(--v-theme-on-surface), .09);
  border-radius: .5rem;
}
.game-skeleton-summary { width: 5rem; height: 1.3125rem; }
.game-skeleton-summary:last-child { width: 9rem; }
.game-skeleton-search { flex: 1 1 14rem; max-width: 24rem; height: 42px; }
.game-skeleton-filters { flex: 0 1 18rem; height: 42px; }
.game-skeleton-heading { width: 6rem; height: 1.5rem; }
.poster-art.game-skeleton { background: rgba(var(--v-theme-on-surface), .09); border-radius: 0; }
@media (max-width: 560px) {
  .game-skeleton-search,
  .game-skeleton-filters { flex: 1 1 100%; max-width: none; }
  .game-skeleton-filters { height: 48px; }
}
.game-release-group + .game-release-group { margin-top: clamp(1.5rem, 4vw, 2rem); }
.game-release-title { margin: 0; scroll-margin-top: 92px; font-size: 1rem; font-weight: 650; }
.game-year-nav {
  position: fixed;
  z-index: 2;
  top: 50%;
  inset-inline-end: 1rem;
  transform: translateY(-50%);
}
.game-year-rail {
  max-height: calc(100dvh - 12rem);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
.game-year-rail button {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: .375rem;
  width: 100%;
  min-height: 24px;
  padding-inline: .25rem;
  border: 0;
  background: transparent;
  font-size: .75rem;
}
.game-year-rail button::after {
  content: '';
  width: .75rem;
  height: 2px;
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), .35);
  transform: scaleX(.67);
  transform-origin: right center;
  transition: transform 160ms ease, background-color 160ms ease;
}
.game-year-rail button span {
  opacity: 0;
  transform: translateX(.25rem);
  transition: opacity 160ms ease, transform 160ms ease;
}
.game-year-rail button:is(:hover, :focus-visible, [aria-current]) span {
  opacity: 1;
  transform: translateX(0);
}
.game-year-rail button[aria-current] { font-weight: 700; }
.game-year-rail button:is(:hover, :focus-visible, [aria-current])::after {
  background: rgb(var(--v-theme-primary));
  transform: scaleX(1);
}
@media (prefers-reduced-motion: reduce) {
  .game-year-rail button span,
  .game-year-rail button::after { transition: none; }
}
.game-year-rail button:focus-visible,
.game-year-select:focus-visible {
  outline: none;
  text-decoration: underline;
  text-underline-offset: .2em;
}
.game-year-picker { display: none; }
@media (max-width: 1180px) {
  .game-year-nav { top: auto; bottom: calc(5.5rem + env(safe-area-inset-bottom)); transform: none; }
  .game-year-rail { display: none; }
  .game-year-picker { display: block; position: relative; }
  .game-year-picker > .v-icon {
    position: absolute;
    top: 50%;
    inset-inline-end: .125rem;
    transform: translateY(-50%);
    pointer-events: none;
  }
  .game-year-select {
    display: block;
    min-height: 36px;
    padding-inline: .125rem 1.125rem;
    border: 0;
    appearance: none;
    background: transparent;
    color: rgb(var(--v-theme-on-surface));
    font-size: .875rem;
  }
}
.game-load-more { display: flex; justify-content: center; margin-top: 1.25rem; }
.game-add {
  position: fixed;
  z-index: 5;
  right: max(1rem, env(safe-area-inset-right));
  bottom: calc(1rem + env(safe-area-inset-bottom));
}
.game-search-header { display: flex; align-items: center; justify-content: space-between; padding: .75rem 1rem .5rem; }
.game-search-header h2 { margin: 0; font-size: 1.25rem; }
.game-search { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .75rem; align-items: center; padding: 0 1rem 1rem; }
.game-search-results { padding: 0 1rem 1rem; }
.game-search-results > p { margin: 0; }
.game-cover { margin-inline-end: .75rem; }
.game-list { border: 1px solid rgba(var(--v-theme-on-surface), .14); border-radius: 10px; }
.game-list :deep(.v-list-item + .v-list-item) { border-top: 1px solid rgba(var(--v-theme-on-surface), .09); }
.game-list :deep(.v-list-item-subtitle) { white-space: normal; }
.poster-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, clamp(128px, 22vw, 156px)), 1fr));
  gap: clamp(.65rem, 2vw, 1rem);
  margin-top: 1rem;
  padding: 0;
  list-style: none;
}
.poster-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--site-border);
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}
.poster-art {
  position: relative;
  aspect-ratio: 2 / 3;
  background: rgb(var(--v-theme-surface-variant));
  color: rgb(var(--v-theme-on-surface-variant));
}
.poster-image { position: absolute; inset: 0; }
.poster-placeholder { position: absolute; inset: 0; margin: auto; font-size: 2.5rem; }
.poster-status {
  position: absolute;
  z-index: 1;
  inset: .5rem auto auto .5rem;
  display: grid;
  place-items: center;
  width: 1.625rem;
  aspect-ratio: 1;
  border-radius: 50%;
  color: #ff8087;
  background: rgba(39, 42, 46, .78);
}
.poster-status[data-status='purchased'] { color: #a3caff; }
.poster-status[data-status='playing'] { color: #ffd080; }
.poster-status[data-status='completed'] { color: #78e39f; }
.poster-caption {
  position: absolute;
  z-index: 1;
  inset: auto 0 0;
  display: grid;
  gap: .125rem;
  padding: 1.25rem .75rem .375rem;
  color: #fff;
  background: linear-gradient(transparent, rgba(0, 0, 0, .78) 1.25rem, rgba(0, 0, 0, .92));
}
.poster-title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: .95rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.poster-release { margin: 0; font-size: .75rem; line-height: 1.2; color: #eee; }
.poster-trigger.v-btn {
  position: absolute;
  z-index: 2;
  inset: 0;
  min-width: 0;
  padding: 0;
  border-radius: inherit;
  color: white;
}
.poster-trigger:focus-visible { outline: 2px solid white; outline-offset: -4px; }
.game-editor { --editor-padding: clamp(1rem, 4vw, 1.5rem); overflow: hidden; }
.editor-form { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.editor-header {
  display: flex;
  flex: none;
  align-items: center;
  gap: .875rem;
  padding: var(--editor-padding);
  background: var(--site-soft);
  border-bottom: 1px solid var(--site-border);
}
.editor-cover {
  position: relative;
  flex: none;
  width: 3.25rem;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface-variant));
}
.editor-cover-placeholder { position: absolute; inset: 0; margin: auto; }
.editor-heading { min-width: 0; }
.editor-heading h2 { margin: 0; font-size: 1.25rem; line-height: 1.35; overflow-wrap: anywhere; }
.editor-heading p { margin: .25rem 0 0; color: var(--site-muted); font-size: .85rem; }
.editor-body { display: grid; gap: .875rem; padding: var(--editor-padding); min-height: 0; overflow: auto; }
.editor-flags { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
.editor-flags .v-btn { min-width: 0; min-height: 44px; }
.editor-flags .v-btn--variant-outlined { border-color: var(--site-border); }
.editor-follow[aria-pressed='true'] :deep(.v-icon) { color: rgb(var(--v-theme-error)); }
.editor-progress-label { margin: 0 0 .375rem; color: var(--site-muted); font-size: .85rem; }
.editor-progress-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  width: 100%;
  height: auto;
  border: 1px solid var(--site-border);
  border-radius: 10px;
}
.editor-progress-options .v-btn { min-width: 0; min-height: 44px; padding-inline: .375rem; border-radius: 0; }
.editor-progress-options .v-btn:first-child { border-start-start-radius: 9px; border-end-start-radius: 9px; }
.editor-progress-options .v-btn:last-child { border-start-end-radius: 9px; border-end-end-radius: 9px; }
.editor-progress-options .v-btn + .v-btn { border-inline-start: 1px solid var(--site-border); }
.editor-progress-options .v-btn[aria-pressed='true'] { color: var(--site-accent); background: var(--site-soft); font-weight: 650; }
.game-date-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr)); gap: .75rem; }
.editor-actions {
  display: flex;
  flex: none;
  justify-content: flex-end;
  gap: .5rem;
  border-top: 1px solid var(--site-border);
  padding: .75rem var(--editor-padding);
}
.empty-records { margin-block: 1.25rem; }
.game-source { flex: none; margin: 0; padding: 0 1rem 1rem; font-size: .875rem; }
</style>
