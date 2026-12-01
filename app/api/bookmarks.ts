import { useHttp, unwrap, type Envelope } from './http'

export type BookmarkClassification = 'group' | 'tag'
export interface BookmarkOption { id: string; name: string }
export interface BookmarkInput { title: string; url: string; groupId: string | null; tagIds: string[] }
export interface Bookmark extends BookmarkInput { id: string; createdAt: string; updatedAt: string }
export interface BookmarkQuery { groupId?: string; tagId?: string; limit: number; offset: number }
interface BookmarkPage { items: Bookmark[]; limit: number; offset: number; hasMore: boolean }

const bookmarksPath = '/personal/bookmarks'
const paths = { group: '/personal/bookmark-groups', tag: '/personal/bookmark-tags' }

export function useBookmarksApi(onAuthError: (status: number, token: string) => void) {
  const { $api } = useHttp({ onAuthError })

  return {
    async list(query: BookmarkQuery, signal: AbortSignal) {
      return unwrap(await $api<Envelope<BookmarkPage>>(bookmarksPath, { query, signal }))
    },
    async random(query: Pick<BookmarkQuery, 'groupId' | 'tagId'>, signal: AbortSignal) {
      return unwrap(await $api<Envelope<Bookmark | null>>(`${bookmarksPath}/random`, { query, signal }))
    },
    async listOptions(kind: BookmarkClassification, signal: AbortSignal) {
      return unwrap(await $api<Envelope<BookmarkOption[]>>(paths[kind], { signal }))
    },
    async saveBookmark(input: BookmarkInput, id?: string) {
      return unwrap(await $api<Envelope<Bookmark>>(id ? `${bookmarksPath}/${id}` : bookmarksPath, {
        method: id ? 'PATCH' : 'POST', body: input,
      }))
    },
    async moveBookmark(id: string, groupId: string | null) {
      return unwrap(await $api<Envelope<Bookmark>>(`${bookmarksPath}/${id}`, { method: 'PATCH', body: { groupId } }))
    },
    async saveOption(kind: BookmarkClassification, name: string, id?: string) {
      const path = paths[kind]
      return unwrap(await $api<Envelope<BookmarkOption>>(id ? `${path}/${id}` : path, {
        method: id ? 'PATCH' : 'POST', body: { name },
      }))
    },
    async remove(kind: 'bookmark' | BookmarkClassification, id: string) {
      const path = kind === 'bookmark' ? bookmarksPath : paths[kind]
      return unwrap(await $api<Envelope<null>>(`${path}/${id}`, { method: 'DELETE' }))
    },
  }
}
