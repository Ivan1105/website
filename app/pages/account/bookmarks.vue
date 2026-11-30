<template>
  <div class="site-container bookmarks-page">
    <v-btn to="/account" variant="text" color="secondary" prepend-icon="mdi-arrow-left">返回个人中心</v-btn>
    <header class="page-heading">
      <h1>个人书签</h1>
      <div v-if="ready" class="page-heading-actions">
        <v-btn
          color="secondary"
          variant="tonal"
          prepend-icon="mdi-shuffle-variant"
          :disabled="listLoading || !!listError || !bookmarks.length"
          :loading="!!randomRequest"
          @click="openRandomBookmark"
        >随机打开</v-btn>
        <v-btn color="primary" prepend-icon="mdi-bookmark-plus-outline" @click="editBookmark()">
          新增书签
        </v-btn>
      </div>
    </header>

    <v-progress-linear v-if="!appStore.authInitialized" indeterminate color="primary" aria-label="正在加载登录状态" />
    <v-card v-else-if="!ready" class="surface-card pa-6">
      <h2>请先登录</h2>
      <v-btn class="mt-4" to="/login" color="primary">前往登录</v-btn>
    </v-card>

    <div v-else class="bookmark-layout">
      <v-card class="surface-card filters">
        <v-btn
          v-if="mobile"
          block
          variant="text"
          :append-icon="filtersOpen ? 'mdi-chevron-up' : 'mdi-chevron-down'"
          :aria-expanded="filtersOpen"
          aria-controls="bookmark-filters"
          @click="filtersOpen = !filtersOpen"
        >分组与标签</v-btn>
        <div v-show="!mobile || filtersOpen" id="bookmark-filters" class="filter-body">
          <v-progress-linear v-if="optionsLoading" indeterminate color="primary" aria-label="正在加载分组和标签" />
          <v-alert v-if="optionsError" type="error" variant="tonal" density="compact" role="alert">
            {{ optionsError }}
            <v-btn size="small" variant="text" @click="loadOptions">重试</v-btn>
          </v-alert>
          <section v-for="section in sections" :key="section.kind" class="filter-section" :aria-label="section.label">
            <div class="section-heading">
              <h2>{{ section.label }}</h2>
              <v-btn
                icon="mdi-plus"
                variant="text"
                size="small"
                color="secondary"
                :aria-label="`新增${section.label}`"
                :title="`新增${section.label}`"
                @click="editOption(section.kind)"
              />
            </div>
            <v-btn
              v-for="filter in section.defaults"
              :key="filter.label"
              class="filter-choice"
              :variant="selection[section.kind] === filter.id ? 'tonal' : 'text'"
              :aria-pressed="selection[section.kind] === filter.id"
              color="secondary"
              @click="selectFilter(section.kind, filter.id)"
            >{{ filter.label }}</v-btn>
            <div v-for="option in section.options" :key="option.id" class="filter-row">
              <v-btn
                class="filter-choice"
                :variant="selection[section.kind] === option.id ? 'tonal' : 'text'"
                :aria-pressed="selection[section.kind] === option.id"
                :title="option.name"
                color="secondary"
                @click="selectFilter(section.kind, option.id)"
              ><span class="filter-name">{{ option.name }}</span></v-btn>
              <v-btn
                icon="mdi-pencil-outline" size="small" variant="text"
                :aria-label="`修改${section.label} ${option.name}`"
                @click="editOption(section.kind, option)"
              />
              <v-btn
                icon="mdi-delete-outline" size="small" variant="text"
                :aria-label="`删除${section.label} ${option.name}`"
                @click="confirmDeletion(section.kind, option.id, option.name)"
              />
            </div>
            <v-btn
              v-if="section.kind === 'group'"
              class="filter-choice"
              :variant="selection.group === 'ungrouped' ? 'tonal' : 'text'"
              :aria-pressed="selection.group === 'ungrouped'"
              color="secondary"
              @click="selectFilter('group', 'ungrouped')"
            >未分组</v-btn>
          </section>
        </div>
      </v-card>

      <section class="bookmark-results" aria-label="书签列表" :aria-busy="listLoading">
        <div v-if="filtered" class="filter-summary">
          <v-chip v-if="selection.group" size="small" color="secondary">{{ activeGroup }}</v-chip>
          <v-chip v-if="selection.tag" size="small" color="secondary">{{ activeTag }}</v-chip>
          <v-btn size="small" variant="text" color="secondary" @click="clearFilters">清除筛选</v-btn>
        </div>
        <div v-if="!listLoading && !listError && bookmarks.length" class="batch-actions">
          <v-checkbox-btn
            class="batch-select"
            :model-value="selectedIds.length === bookmarks.length"
            :indeterminate="selectedIds.length > 0 && selectedIds.length < bookmarks.length"
            :label="selectedIds.length ? `已选 ${selectedIds.length} 条` : '选择本页书签'"
            aria-label="选择本页全部书签"
            @update:model-value="togglePageSelection"
          />
          <span class="sr-only" aria-live="polite">已选 {{ selectedIds.length }} 条</span>
          <v-btn
            v-if="selectedIds.length"
            color="secondary"
            variant="tonal"
            prepend-icon="mdi-folder-move-outline"
            :disabled="!optionsReady"
            @click="openMove"
          >移动到分组</v-btn>
        </div>
        <v-progress-linear v-if="listLoading" indeterminate color="primary" aria-label="正在加载书签" />
        <v-alert v-else-if="listError" type="error" variant="tonal" role="alert">
          {{ listError }}
          <v-btn variant="text" @click="loadBookmarks()">重试</v-btn>
        </v-alert>
        <v-card v-else-if="!bookmarks.length" class="surface-card empty-state">
          <v-icon icon="mdi-bookmark-outline" size="32" color="secondary" aria-hidden="true" />
          <h2>{{ filtered ? '没有符合筛选条件的书签' : '还没有书签' }}</h2>
          <v-btn v-if="filtered" variant="text" color="secondary" @click="clearFilters">查看全部书签</v-btn>
          <v-btn v-else variant="text" color="secondary" @click="editBookmark()">新增书签</v-btn>
        </v-card>
        <ul v-else class="bookmark-list">
          <li v-for="bookmark in bookmarks" :key="bookmark.id">
            <v-card class="surface-card bookmark-row" :class="{ 'bookmark-row-selected': selectedIds.includes(bookmark.id) }">
              <div class="bookmark-row-layout">
                <v-checkbox-btn
                  class="bookmark-select"
                  v-model="selectedIds"
                  :value="bookmark.id"
                  :aria-label="`选择书签 ${bookmark.title}`"
                />
                <div class="bookmark-info">
                  <h2>
                    <a v-if="safeLink(bookmark.url)" :href="bookmark.url" target="_blank" rel="noopener noreferrer">
                      {{ bookmark.title }} <v-icon icon="mdi-open-in-new" size="15" aria-hidden="true" />
                      <span class="sr-only">（在新标签页打开）</span>
                    </a>
                    <span v-else>{{ bookmark.title }}</span>
                  </h2>
                  <div class="bookmark-url">{{ bookmark.url }}</div>
                  <div class="bookmark-chips">
                    <v-chip size="small" prepend-icon="mdi-folder-outline">{{ groupLabel(bookmark.groupId) }}</v-chip>
                    <v-chip v-for="id in bookmark.tagIds" :key="id" size="small" color="secondary">
                      {{ tagNames.get(id) ?? '标签' }}
                    </v-chip>
                  </div>
                </div>
                <div class="bookmark-actions">
                  <v-btn
                    icon="mdi-pencil-outline" variant="text" size="small"
                    :aria-label="`修改书签 ${bookmark.title}`" @click="editBookmark(bookmark)"
                  />
                  <v-btn
                    icon="mdi-delete-outline" variant="text" size="small"
                    :aria-label="`删除书签 ${bookmark.title}`" @click="confirmDeletion('bookmark', bookmark.id, bookmark.title)"
                  />
                </div>
              </div>
            </v-card>
          </li>
        </ul>
        <nav v-if="!listError && (offset > 0 || hasMore)" class="pagination" aria-label="书签分页">
          <v-btn variant="text" :disabled="listLoading || offset === 0" @click="changePage(-1)">上一页</v-btn>
          <span>第 {{ offset / pageSize + 1 }} 页</span>
          <v-btn variant="text" :disabled="listLoading || !hasMore" @click="changePage(1)">下一页</v-btn>
        </nav>
      </section>
    </div>

    <v-dialog :model-value="movingOpen" :persistent="saving" max-width="460" @update:model-value="closeMove">
      <v-card title="移动到分组">
        <v-form @submit.prevent="moveSelected">
          <v-card-text>
            <p class="mb-4">移动 {{ selectedIds.length }} 条书签。</p>
            <v-alert v-if="moveError" class="mb-4" type="error" variant="tonal" role="alert">{{ moveError }}</v-alert>
            <v-select
              v-model="moveTarget" :items="moveOptions" item-title="name" item-value="id"
              label="目标分组" :disabled="saving"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn variant="text" :disabled="saving" @click="closeMove(false)">取消</v-btn>
            <v-btn color="primary" type="submit" :loading="saving" :disabled="saving || !moveTarget">移动</v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>

    <v-dialog :model-value="editor !== null" :persistent="saving" max-width="540" @update:model-value="closeEditor">
      <v-card v-if="editor" :title="editorTitle">
        <v-form @submit.prevent="saveEditor">
          <v-card-text>
            <v-alert v-if="editorError" class="mb-4" type="error" variant="tonal" role="alert">{{ editorError }}</v-alert>
            <template v-if="editor.kind === 'bookmark'">
              <v-text-field v-model="bookmarkDraft.title" label="标题" maxlength="255" autofocus :disabled="saving" />
              <v-text-field
                v-model="bookmarkDraft.url" label="链接" inputmode="url" maxlength="2048"
                placeholder="https://example.com" :disabled="saving"
              />
              <v-select
                v-model="bookmarkDraft.groupId" :items="groups" item-title="name" item-value="id"
                label="分组" placeholder="未分组" clearable :disabled="saving || !optionsReady"
              />
              <v-select
                v-model="bookmarkDraft.tagIds" :items="tags" item-title="name" item-value="id"
                label="标签" multiple chips closable-chips clearable :disabled="saving || !optionsReady"
              />
              <p v-if="optionsError" class="muted">请先关闭弹窗并重试加载分组与标签。</p>
            </template>
            <v-text-field v-else v-model="optionName" label="名称" maxlength="64" autofocus :disabled="saving" />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn variant="text" :disabled="saving" @click="closeEditor(false)">取消</v-btn>
            <v-btn color="primary" type="submit" :loading="saving" :disabled="saving || (editor?.kind === 'bookmark' && !optionsReady)">保存</v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>

    <v-dialog :model-value="deletion !== null" :persistent="saving" max-width="460" @update:model-value="closeDeletion">
      <v-card v-if="deletion" :title="`删除${labels[deletion.kind]}`">
        <v-card-text>
          <p class="delete-name">确定删除「{{ deletion.name }}」？{{ deleteEffects[deletion.kind] }}</p>
          <v-alert v-if="editorError" class="mt-4" type="error" variant="tonal" role="alert">{{ editorError }}</v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="closeDeletion(false)">取消</v-btn>
          <v-btn color="error" :loading="saving" :disabled="saving" @click="deleteItem">删除</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { useBookmarksApi, type Bookmark, type BookmarkClassification, type BookmarkInput, type BookmarkOption } from '@/api/bookmarks'
import { isApiError } from '@/api'
import { useAppStore } from '@/stores/app'

useHead({ title: '个人书签' })

type Resource = 'bookmark' | BookmarkClassification

const appStore = useAppStore()
const { mobile } = useDisplay()
const ready = computed(() => appStore.authInitialized && appStore.isLoggedIn)
const api = useBookmarksApi((status, token) => {
  if (status === 401 && token === appStore.token) appStore.clearAuth()
})
const labels = { bookmark: '书签', group: '分组', tag: '标签' }
const deleteEffects = {
  bookmark: '',
  group: '组内的书签会保留并移到未分组。',
  tag: '带有此标签的书签会保留。',
}
const pageSize = 50
const groups = shallowRef<BookmarkOption[]>([])
const tags = shallowRef<BookmarkOption[]>([])
const bookmarks = shallowRef<Bookmark[]>([])
const selection = reactive<Record<BookmarkClassification, string | null>>({ group: null, tag: null })
const offset = ref(0)
const hasMore = ref(false)
const filtersOpen = ref(false)
const listLoading = ref(false)
const listError = ref('')
const optionsLoading = ref(false)
const optionsError = ref('')
const optionsReady = ref(false)
const editor = ref<{ kind: Resource; id?: string } | null>(null)
const bookmarkDraft = reactive<BookmarkInput>({ title: '', url: '', groupId: null, tagIds: [] })
const optionName = ref('')
const deletion = ref<{ kind: Resource; id: string; name: string } | null>(null)
const editorError = ref('')
const saving = ref(false)
const selectedIds = ref<string[]>([])
const movingOpen = ref(false)
const moveTarget = ref<string | null>(null)
const moveError = ref('')
const moveOptions = computed(() => [...groups.value, { id: 'ungrouped', name: '未分组' }])
let listRequest: AbortController | undefined
let optionsRequest: AbortController | undefined
const randomRequest = shallowRef<AbortController | null>(null)
let sessionVersion = 0

const sections = computed(() => [
  {
    kind: 'group' as const, label: labels.group, options: groups.value,
    defaults: [{ id: null, label: '全部分组' }],
  },
  {
    kind: 'tag' as const, label: labels.tag, options: tags.value,
    defaults: [{ id: null, label: '全部标签' }],
  },
])
const groupNames = computed(() => new Map(groups.value.map(({ id, name }) => [id, name])))
const tagNames = computed(() => new Map(tags.value.map(({ id, name }) => [id, name])))
const filtered = computed(() => Boolean(selection.group || selection.tag))
const activeGroup = computed(() => groupLabel(selection.group === 'ungrouped' ? null : selection.group))
const activeTag = computed(() => tagNames.value.get(selection.tag ?? '') ?? '所选标签')
const editorTitle = computed(() => editor.value
  ? `${editor.value.id ? '修改' : '新增'}${labels[editor.value.kind]}`
  : '')

function groupLabel(id: string | null) {
  return id ? groupNames.value.get(id) ?? '分组' : '未分组'
}

function errorMessage(error: unknown, fallback: string) {
  return isApiError(error) ? error.message : fallback
}

function safeLink(value: string) {
  if (!/^https?:\/\//i.test(value)) return false
  try {
    const { protocol, hostname } = new URL(value)
    return Boolean(hostname) && (protocol === 'https:' || protocol === 'http:')
  } catch {
    return false
  }
}

async function loadOptions() {
  if (!ready.value) return
  optionsRequest?.abort()
  const request = new AbortController()
  optionsRequest = request
  optionsLoading.value = true
  optionsError.value = ''
  try {
    const [nextGroups, nextTags] = await Promise.all([
      api.listOptions('group', request.signal), api.listOptions('tag', request.signal),
    ])
    if (request.signal.aborted) return
    groups.value = nextGroups
    tags.value = nextTags
    optionsReady.value = true
    const groupRemoved = selection.group && selection.group !== 'ungrouped' && !groupNames.value.has(selection.group)
    const tagRemoved = selection.tag && !tagNames.value.has(selection.tag)
    if (groupRemoved || tagRemoved) {
      if (groupRemoved) selection.group = null
      if (tagRemoved) selection.tag = null
      offset.value = 0
      void loadBookmarks()
    }
  } catch (error) {
    if (!request.signal.aborted) {
      optionsReady.value = false
      optionsError.value = errorMessage(error, '无法加载分组和标签。')
    }
  } finally {
    if (optionsRequest === request) optionsLoading.value = false
  }
}

async function loadBookmarks(fallbackPage = false) {
  if (!ready.value) return
  listRequest?.abort()
  const request = new AbortController()
  listRequest = request
  listLoading.value = true
  listError.value = ''
  try {
    const page = await api.list({
      groupId: selection.group ?? undefined, tagId: selection.tag ?? undefined,
      limit: pageSize, offset: offset.value,
    }, request.signal)
    if (request.signal.aborted) return
    if (fallbackPage && !page.items.length && offset.value > 0) {
      offset.value -= pageSize
      await loadBookmarks(true)
      return
    }
    bookmarks.value = page.items
    const visibleIds = new Set(page.items.map(({ id }) => id))
    selectedIds.value = selectedIds.value.filter((id) => visibleIds.has(id))
    hasMore.value = page.hasMore
  } catch (error) {
    if (!request.signal.aborted) listError.value = errorMessage(error, '无法加载书签。')
  } finally {
    if (listRequest === request) listLoading.value = false
  }
}

function selectFilter(kind: BookmarkClassification, id: string | null) {
  if (selection[kind] === id) return
  selection[kind] = id
  offset.value = 0
  void loadBookmarks()
}

function clearFilters() {
  selection.group = null
  selection.tag = null
  offset.value = 0
  void loadBookmarks()
}

function changePage(direction: -1 | 1) {
  offset.value += direction * pageSize
  void loadBookmarks(true)
}

async function openRandomBookmark() {
  if (!ready.value || listLoading.value || listError.value || !bookmarks.value.length || randomRequest.value) return

  const tab = window.open('about:blank', '_blank')
  if (!tab) {
    appStore.setNotice('浏览器阻止了新标签页，请允许弹出窗口后重试。')
    return
  }
  tab.opener = null
  const request = new AbortController()
  randomRequest.value = request
  const groupId = selection.group ?? undefined
  const tagId = selection.tag ?? undefined
  let opened = false
  try {
    let candidate: string | undefined
    let seen = 0
    let nextOffset = 0
    let more = true
    while (more && !request.signal.aborted && !tab.closed) {
      const page = await api.list({ groupId, tagId, limit: 100, offset: nextOffset }, request.signal)
      for (const { url } of page.items) {
        if (!safeLink(url)) continue
        // Keep one uniformly sampled URL as more pages arrive.
        seen += 1
        if (Math.random() < 1 / seen) candidate = url
      }
      nextOffset += page.items.length
      more = page.hasMore && page.items.length > 0
    }
    if (request.signal.aborted || tab.closed) return
    if (!candidate) {
      appStore.setNotice('当前筛选下没有可打开的书签。')
      return
    }
    tab.location.replace(candidate)
    opened = true
  } catch (error) {
    if (!request.signal.aborted) appStore.setNotice(errorMessage(error, '无法随机打开书签，请重试。'))
  } finally {
    if (!opened) tab.close()
    if (randomRequest.value === request) randomRequest.value = null
  }
}

watch([() => selection.group, () => selection.tag], () => randomRequest.value?.abort(), { flush: 'sync' })

watch([() => selection.group, () => selection.tag, offset], () => { selectedIds.value = [] }, { flush: 'sync' })

function togglePageSelection(checked: boolean | null) {
  selectedIds.value = checked ? bookmarks.value.map(({ id }) => id) : []
}

function openMove() {
  moveTarget.value = null
  moveError.value = ''
  movingOpen.value = true
}

function closeMove(open: boolean) {
  if (open || saving.value) return
  movingOpen.value = false
  if (moveError.value) void loadBookmarks(true)
}

async function moveSelected() {
  if (!ready.value || saving.value || !moveTarget.value || !selectedIds.value.length) return
  const version = sessionVersion
  const groupId = moveTarget.value === 'ungrouped' ? null : moveTarget.value
  const ids = [...selectedIds.value]
  const failed: string[] = []
  let failure = ''
  saving.value = true
  moveError.value = ''
  try {
    for (const id of ids) {
      if (version !== sessionVersion) return
      try {
        await api.moveBookmark(id, groupId)
      } catch (error) {
        failed.push(id)
        failure ||= errorMessage(error, '请稍后重试。')
      }
    }
    if (version !== sessionVersion) return
    selectedIds.value = failed
    if (failed.length) {
      moveError.value = `已移动 ${ids.length - failed.length} 条，${failed.length} 条失败。 ${failure}`
    } else {
      movingOpen.value = false
    }
  } finally {
    if (version === sessionVersion) saving.value = false
  }
  if (!failed.length) void loadBookmarks(true)
}

function editBookmark(bookmark?: Bookmark) {
  editorError.value = ''
  bookmarkDraft.title = bookmark?.title ?? ''
  bookmarkDraft.url = bookmark?.url ?? ''
  bookmarkDraft.groupId = bookmark ? bookmark.groupId : selection.group === 'ungrouped' ? null : selection.group
  bookmarkDraft.tagIds = bookmark ? [...bookmark.tagIds] : selection.tag ? [selection.tag] : []
  editor.value = { kind: 'bookmark', id: bookmark?.id }
}

function editOption(kind: BookmarkClassification, option?: BookmarkOption) {
  editorError.value = ''
  optionName.value = option?.name ?? ''
  editor.value = { kind, id: option?.id }
}

function confirmDeletion(kind: Resource, id: string, name: string) {
  editorError.value = ''
  deletion.value = { kind, id, name }
}

function closeEditor(open: boolean) {
  if (!open && !saving.value) editor.value = null
}

function closeDeletion(open: boolean) {
  if (!open && !saving.value) deletion.value = null
}

function validateBookmark(input: BookmarkInput) {
  if (!input.title || input.title.length > 255) return '请输入 1 至 255 个字符的标题。'
  if (input.url.length > 2048 || !safeLink(input.url)) return '请输入不超过 2048 个字符的 HTTP 或 HTTPS 链接。'
  if (input.tagIds.length > 50) return '每条书签最多允许 50 个标签。'
  return ''
}

async function saveEditor() {
  const draft = editor.value
  if (!draft || saving.value || !ready.value) return
  const version = sessionVersion
  editorError.value = ''
  const input = draft.kind === 'bookmark' ? {
    title: bookmarkDraft.title.trim(), url: bookmarkDraft.url.trim(),
    groupId: bookmarkDraft.groupId ?? null, tagIds: [...new Set(bookmarkDraft.tagIds ?? [])],
  } : null
  const name = optionName.value.trim()
  const validation = input ? validateBookmark(input) : !name || name.length > 64 ? '请输入 1 至 64 个字符的名称。' : ''
  if (validation) {
    editorError.value = validation
    return
  }

  saving.value = true
  try {
    if (draft.kind === 'bookmark') {
      if (!input || !optionsReady.value) return
      await api.saveBookmark(input, draft.id)
    } else {
      await api.saveOption(draft.kind, name, draft.id)
    }
    if (version !== sessionVersion) return
    editor.value = null
    if (draft.kind === 'bookmark') {
      if (!draft.id) offset.value = 0
      void loadBookmarks(true)
    } else {
      void loadOptions()
    }
  } catch (error) {
    if (version === sessionVersion) editorError.value = errorMessage(error, '保存失败，请重试。')
  } finally {
    if (version === sessionVersion) saving.value = false
  }
}

async function deleteItem() {
  const target = deletion.value
  if (!target || saving.value || !ready.value) return
  const version = sessionVersion
  saving.value = true
  editorError.value = ''
  try {
    await api.remove(target.kind, target.id)
    if (version !== sessionVersion) return
    deletion.value = null
    if (target.kind !== 'bookmark') {
      if (selection[target.kind] === target.id) {
        selection[target.kind] = null
        offset.value = 0
      }
      void loadOptions()
    }
    void loadBookmarks(true)
  } catch (error) {
    if (version === sessionVersion) editorError.value = errorMessage(error, '删除失败，请重试。')
  } finally {
    if (version === sessionVersion) saving.value = false
  }
}

function resetSession() {
  sessionVersion++
  listRequest?.abort()
  optionsRequest?.abort()
  randomRequest.value?.abort()
  randomRequest.value = null
  bookmarks.value = []
  groups.value = []
  tags.value = []
  selection.group = null
  selection.tag = null
  offset.value = 0
  hasMore.value = false
  filtersOpen.value = false
  listLoading.value = false
  optionsLoading.value = false
  optionsReady.value = false
  listError.value = ''
  optionsError.value = ''
  editorError.value = ''
  editor.value = null
  deletion.value = null
  Object.assign(bookmarkDraft, { title: '', url: '', groupId: null, tagIds: [] })
  optionName.value = ''
  saving.value = false
  selectedIds.value = []
  movingOpen.value = false
  moveTarget.value = null
  moveError.value = ''
}

watch([() => appStore.authInitialized, () => appStore.token], () => {
  resetSession()
  if (ready.value) {
    void loadOptions()
    void loadBookmarks()
  }
}, { immediate: import.meta.client, flush: 'sync' })

onBeforeUnmount(resetSession)
</script>

<style scoped>
.bookmarks-page { padding-block: clamp(1.25rem, 4vw, 3rem) 4rem; }
.page-heading, .section-heading, .filter-summary, .bookmark-actions, .pagination, .batch-actions {
  display: flex;
  align-items: center;
  gap: .5rem;
}
.page-heading { justify-content: space-between; margin: 1rem 0 1.5rem; flex-wrap: wrap; }
.page-heading-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
.page-heading h1 { font-size: clamp(1.8rem, 4vw, 2.6rem); }
.bookmark-layout { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 1rem; }
.filter-body { padding: .75rem; }
.filter-section + .filter-section {
  border-top: 1px solid rgba(var(--v-theme-on-surface), .12);
  margin-top: .75rem;
  padding-top: .75rem;
}
.section-heading { justify-content: space-between; padding-inline: .5rem 0; }
.section-heading h2, .bookmark-info h2, .empty-state h2 { font-size: 1rem; }
.filter-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; }
.filter-choice { width: 100%; min-width: 0; justify-content: flex-start; text-transform: none; }
.filter-choice :deep(.v-btn__content) { min-width: 0; }
.filter-name { overflow: hidden; text-overflow: ellipsis; }
.filter-summary { flex-wrap: wrap; margin-bottom: .75rem; }
.batch-actions { flex-wrap: wrap; margin-bottom: .65rem; }
.batch-select { flex: 0 0 auto; color: rgb(var(--v-theme-on-surface-variant)); }
.filter-summary :deep(.v-chip) { max-width: 100%; }
.filter-summary :deep(.v-chip__content) { white-space: normal; overflow-wrap: anywhere; }
.bookmark-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .65rem; }
.bookmark-row { padding: .75rem .75rem .85rem; }
.bookmark-row-layout {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: .5rem;
}
.bookmark-row-selected { background: rgba(var(--v-theme-primary), .1); border-color: rgb(var(--v-theme-primary)); }
.bookmark-select { grid-area: 1 / 1; min-width: 0; }
.bookmark-info { grid-area: 1 / 2; min-width: 0; padding-top: .35rem; overflow-wrap: anywhere; }
.bookmark-info h2 { margin: 0; line-height: 1.45; }
.bookmark-info a { color: rgb(var(--v-theme-secondary)); text-decoration: none; }
.bookmark-info a:hover, .bookmark-info a:focus-visible { text-decoration: underline; }
.bookmark-url {
  color: rgb(var(--v-theme-on-surface-variant));
  font-size: .85rem;
  margin-top: .25rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bookmark-chips { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .55rem; }
.bookmark-actions { grid-area: 1 / 3; gap: 0; flex: none; }
.pagination { justify-content: center; margin-top: .75rem; }
.empty-state { padding: 2rem 1rem; text-align: center; display: grid; justify-items: center; gap: .7rem; }
.delete-name { overflow-wrap: anywhere; }
@media (max-width: 599px) {
  .bookmark-row { padding: .55rem; }
  .bookmark-row-layout { grid-template-columns: auto minmax(0, 1fr); }
  .bookmark-actions { grid-area: 2 / 2; justify-self: end; }
  .bookmark-chips :deep(.v-chip) { max-width: 100%; }
}
@media (min-width: 960px) {
  .bookmark-layout { grid-template-columns: minmax(15rem, 17rem) minmax(0, 1fr); gap: 1.5rem; }
}
</style>
