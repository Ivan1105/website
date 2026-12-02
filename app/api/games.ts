import { useHttp, unwrap, type Envelope } from './http'

export type PlayStatus = 'playing' | 'completed'
export type GameFilterStatus = 'unpurchased' | 'unplayed' | PlayStatus
export interface GamePurchase { purchasedOn: string | null; amount: string | null }
export interface GameProgress { status: PlayStatus; startedOn: string | null; completedOn: string | null }
export interface GameSummary { catalogId: number; name: string; coverUrl: string | null; releaseYear: number | null; releasedOn: string | null }
export interface GameRecord extends GameSummary {
  following: boolean
  purchase: GamePurchase | null
  progress: GameProgress | null
}
export interface GameCandidate extends GameSummary { originalName: string | null; platforms: string[]; record: GameRecord | null }
export type GameUpdate = Partial<Pick<GameRecord, 'following' | 'purchase' | 'progress'>>
export interface GameCollectionSummary { completedCount: number; purchasedCount: number; totalSpentCny: string }
export interface GameYearAnchor { year: number | null; offset: number }
interface GamePage { items: GameRecord[]; limit: number; offset: number; hasMore: boolean; summary?: GameCollectionSummary; yearIndex?: GameYearAnchor[] }

const path = '/personal/games'

export function useGamesApi(onAuthError: (status: number, token: string) => void) {
  const { $api } = useHttp({ onAuthError })
  return {
    async list(limit: number, offset: number, currentYear: number, filters: { q?: string; status?: GameFilterStatus }, signal: AbortSignal) {
      const query = { view: 'all', limit, offset, currentYear, ...filters, ...(offset === 0 ? { includeSummary: '1' } : {}) }
      return unwrap(await $api<Envelope<GamePage>>(path, { query, signal }))
    },
    async search(q: string, signal: AbortSignal) {
      return unwrap(await $api<Envelope<GameCandidate[]>>(`${path}/search`, { query: { q }, signal }))
    },
    async save(catalogId: number, body: GameUpdate) {
      return unwrap(await $api<Envelope<GameRecord | null>>(`${path}/${catalogId}`, { method: 'PATCH', body }))
    },
  }
}
