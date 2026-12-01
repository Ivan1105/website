import { useAppStore } from '@/stores/app'
import { useHttp, unwrap, type Envelope } from './http'

export const TOUR_STATUSES = ['planned', 'ongoing', 'completed', 'cancelled', 'unknown'] as const
export const CONFIDENCE_LEVELS = ['confirmed', 'probable', 'unconfirmed', 'conflicting'] as const
export const SONG_SINGERS = ['初音ミク', '鏡音リン', '鏡音レン', '巡音ルカ', 'MEIKO', 'KAITO', '重音テト'] as const
export const EVENT_TYPES = ['concert', 'festival', 'live_stream', 'special', 'unknown'] as const
export const EVENT_STATUSES = ['planned', 'completed', 'cancelled', 'postponed', 'unknown'] as const
export const SOURCE_TYPES = ['official', 'official_pdf', 'ticket', 'setlist', 'fan_report', 'video', 'database', 'unknown'] as const
export const SOURCE_RELIABILITIES = ['high', 'medium', 'low', 'unknown'] as const
export const SOURCE_RELATION_TYPES = ['tour_info', 'setlist', 'venue', 'schedule', 'media', 'other'] as const

export type TourStatus = typeof TOUR_STATUSES[number]
export type Confidence = typeof CONFIDENCE_LEVELS[number]
export type SongSinger = typeof SONG_SINGERS[number]
export type EventType = typeof EVENT_TYPES[number]
export type EventStatus = typeof EVENT_STATUSES[number]
export type SourceType = typeof SOURCE_TYPES[number]
export type SourceReliability = typeof SOURCE_RELIABILITIES[number]
export type SourceRelationType = typeof SOURCE_RELATION_TYPES[number]
export type ConcertResource = 'series' | 'events' | 'tours' | 'venues' | 'songs' | 'sources' | 'media'

export interface ConcertPaginationDTO {
  page: number
  page_size: number
  total: number
  has_more: boolean
}

export interface ConcertPageDTO<T> {
  items: T[]
  pagination: ConcertPaginationDTO
}

export interface BaseConcertDTO {
  id: number
  created_at: string
  updated_at: string
}

export interface SeriesInput {
  cover_path?: string | null
  slug: string
  name: string
  name_original?: string | null
  aliases?: string[] | null
  description?: string | null
}

export interface SeriesDTO extends BaseConcertDTO {
  cover_path: string | null
  slug: string
  name: string
  name_original: string | null
  aliases: string[] | null
  description: string | null
  tour_count: number
}

export type SeriesSummaryDTO = Pick<SeriesDTO, 'id' | 'name'>

export interface TourDTO extends BaseConcertDTO {
  series_id: number | null
  series: SeriesSummaryDTO | null
  theme_song_id: number | null
  theme_song: Pick<SongDTO, 'id' | 'title'> | null
  slug: string
  name: string
  name_original: string | null
  aliases: string[] | null
  organizer: string | null
  start_date: string | null
  end_date: string | null
  status: TourStatus
  confidence: Confidence
  notes: string | null
  event_count?: number
}

export interface TourInput {
  series_id?: number | null
  theme_song_id?: number | null
  slug: string
  name: string
  name_original?: string | null
  aliases?: string[] | null
  organizer?: string | null
  start_date?: string | null
  end_date?: string | null
  status?: TourStatus
  confidence?: Confidence
  notes?: string | null
}

export interface VenueDTO extends BaseConcertDTO {
  slug: string
  name: string
  name_original: string | null
  city: string
  prefecture: string | null
  country_code: string | null
  address: string | null
  timezone: string
  latitude: number | null
  longitude: number | null
  official_url: string | null
}

export interface VenueInput {
  slug: string
  name: string
  name_original?: string | null
  city: string
  prefecture?: string | null
  country_code?: string | null
  address?: string | null
  timezone: string
  latitude?: number | null
  longitude?: number | null
  official_url?: string | null
}

export interface SongDTO extends BaseConcertDTO {
  slug: string
  title: string
  aliases: string[] | null
  singer: string | null
  producer: string | null
  notes: string | null
  callbook_count: number
}

export interface SongInput {
  slug: string
  title: string
  aliases?: string[] | null
  singer?: string | null
  producer?: string | null
  notes?: string | null
}

export interface CallbookPageDTO extends BaseConcertDTO {
  callbook_id: number
  page_no: number
  image_reference: string
}

export interface CallbookDTO extends BaseConcertDTO {
  song_id: number
  song_title: string
  metadata_text: string
  source: string
  pages: CallbookPageDTO[]
}

export interface CallbookPatch {
  metadata_text: string
  source: string
}

export interface SourceDTO extends BaseConcertDTO {
  url: string
  title: string | null
  publisher: string | null
  source_type: SourceType
  reliability: SourceReliability
  published_at: string | null
  accessed_at: string | null
  content_hash: string | null
  archived_url: string | null
}

export interface SourceInput {
  url: string
  title?: string | null
  publisher?: string | null
  source_type?: SourceType
  reliability?: SourceReliability
  published_at?: string | null
  accessed_at?: string | null
  content_hash?: string | null
  archived_url?: string | null
}

export interface EventDTO extends BaseConcertDTO {
  tour_id: number | null
  venue_id: number | null
  slug: string
  official_name: string
  event_type: EventType
  city: string | null
  timezone: string
  starts_at_utc: string | null
  ends_at_utc: string | null
  local_date: string | null
  local_start_time: string | null
  status: EventStatus
  confidence: Confidence
  notes: string | null
  miku_percent: number | null
  miku_solo_count: number
  setlist_count: number
}

export interface EventInput {
  tour_id?: number | null
  venue_id?: number | null
  slug: string
  official_name: string
  event_type?: EventType
  city?: string | null
  timezone: string
  starts_at_utc?: string | null
  ends_at_utc?: string | null
  local_date?: string | null
  local_start_time?: string | null
  status?: EventStatus
  confidence?: Confidence
  notes?: string | null
}

export interface TourMediaInput {
  title: string
  source: 'BD' | 'TV'
  event_id: number
  platform: 'emby' | 'bilibili'
  resource_url?: string | null
}

export const mediaSourceItems = ['BD', 'TV'] as const
export const mediaPlatformLabels: Record<TourMediaInput['platform'], string> = { emby: 'Emby', bilibili: '哔哩哔哩' }
export const mediaPlatformItems = Object.entries(mediaPlatformLabels).map(([value, title]) => ({ title, value }))

export interface TourMediaDTO extends TourMediaInput {
  id: number
  tour_id: number
  resource_url: string | null
}

export interface ConcertMediaDTO extends TourMediaDTO {
  tour_name: string
  event_name: string
  event_date: string | null
}

export interface TourMediaCollection {
  items: TourMediaDTO[]
  version: string
}

export type ConcertMediaWrite = TourMediaInput & { tour_id: number }

export interface TourSourceInput {
  source_id: number
  relation_type: SourceRelationType
  is_primary?: boolean
  note?: string | null
}

export interface TourSourceDTO extends Required<Pick<TourSourceInput, 'source_id' | 'relation_type'>> {
  tour_id: number
  is_primary: boolean
  note: string | null
  source: SourceDTO | null
}

export interface SetlistItemInput {
  song_id: number
  version_label?: string | null
  is_encore?: boolean
  is_medley?: boolean
  is_tape_song?: boolean
  confidence?: Confidence
  notes?: string | null
}

export interface SetlistItemDTO extends BaseConcertDTO {
  event_id: number
  position: number
  song_id: number | null
  version_label: string | null
  is_encore: boolean
  is_medley: boolean
  is_tape_song: boolean
  confidence: Confidence
  notes: string | null
  song: SongDTO | null
}

export interface ListQuery {
  page?: number
  page_size?: number
  q?: string
  [key: string]: string | number | undefined
}

export type PublicSeriesDTO = Omit<SeriesDTO, 'created_at' | 'updated_at'>
export type PublicTourDTO = Pick<TourDTO, 'id' | 'slug' | 'name' | 'aliases' | 'organizer' | 'start_date' | 'end_date' | 'status' | 'confidence' | 'event_count' | 'series' | 'theme_song_id' | 'theme_song'>
export type PublicVenueDTO = Pick<VenueDTO, 'id' | 'slug' | 'name' | 'city' | 'prefecture' | 'timezone'>
export type PublicSongDTO = Pick<SongDTO, 'id' | 'slug' | 'title' | 'aliases' | 'singer' | 'producer'>
export type PublicSourceDTO = Pick<SourceDTO, 'id' | 'url' | 'title' | 'publisher' | 'source_type' | 'reliability'>
export type PublicEventDTO = Pick<EventDTO, 'id' | 'slug' | 'official_name' | 'event_type' | 'city' | 'local_date' | 'status' | 'confidence' | 'miku_percent' | 'miku_solo_count' | 'setlist_count'>
export type PublicSetlistItemDTO = Pick<SetlistItemDTO, 'id' | 'position' | 'song_id' | 'version_label' | 'is_encore' | 'is_medley' | 'is_tape_song'> & {
  song: Pick<SongDTO, 'title' | 'singer' | 'producer'> | null
}

const encodeId = (id: number) => encodeURIComponent(String(id))

export const useConcertAdminApi = () => {
  const appStore = useAppStore()
  const { $api } = useHttp({
    onAuthError(status, token) {
      if (appStore.token !== token) return
      if (status === 401) appStore.clearAuth()
      else if (appStore.userInfo?.role === 'admin') {
        appStore.setUserInfo({ ...appStore.userInfo, role: 'user' })
      }
    },
  })

  const get = async <T>(path: string, query?: ListQuery): Promise<T> => {
    const response = await $api<T | Envelope<T>>(path, { method: 'GET', query })
    return unwrap(response)
  }

  const post = async <T, B extends object = object>(path: string, body: B): Promise<T> => {
    const response = await $api<T | Envelope<T>>(path, { method: 'POST', body })
    return unwrap(response)
  }

  const patch = async <T, B extends object = object>(path: string, body: B): Promise<T> => {
    const response = await $api<T | Envelope<T>>(path, { method: 'PATCH', body })
    return unwrap(response)
  }

  const put = async <T, B extends object = object>(path: string, body: B): Promise<T> => {
    const response = await $api<T | Envelope<T>>(path, { method: 'PUT', body })
    return unwrap(response)
  }

  const remove = async (path: string): Promise<{ id: number }> => {
    const response = await $api<{ id: number } | Envelope<{ id: number }>>(path, { method: 'DELETE' })
    return unwrap(response)
  }

  const base = '/admin/concerts'
  const concertAdminApi = {
    listSeries: (query: ListQuery = {}) => get<ConcertPageDTO<SeriesDTO>>(base + '/series', query),
    getSeries: (id: number) => get<SeriesDTO>(base + '/series/' + encodeId(id)),
    createSeries: (input: SeriesInput) => post<SeriesDTO>(base + '/series', input),
    updateSeries: (id: number, input: Partial<SeriesInput>) => patch<SeriesDTO>(base + '/series/' + encodeId(id), input),
    deleteSeries: (id: number) => remove(base + '/series/' + encodeId(id)),

    listTours: (query: ListQuery = {}) => get<ConcertPageDTO<TourDTO>>(`${base}/tours`, query),
    getTour: (id: number) => get<TourDTO>(`${base}/tours/${encodeId(id)}`),
    createTour: (input: TourInput) => post<TourDTO>(`${base}/tours`, input),
    updateTour: (id: number, input: Partial<TourInput>) => patch<TourDTO>(`${base}/tours/${encodeId(id)}`, input),
    deleteTour: (id: number) => remove(`${base}/tours/${encodeId(id)}`),
    getTourSources: (id: number) => get<TourSourceDTO[]>(`${base}/tours/${encodeId(id)}/sources`),
    getTourMedia: (id: number) => get<TourMediaCollection>(`${base}/tours/${encodeId(id)}/media`),
    replaceTourMedia: (id: number, items: (TourMediaInput & { id?: number })[], version: string) => put<TourMediaCollection>(`${base}/tours/${encodeId(id)}/media`, { items, version }),
    createMedia: (input: ConcertMediaWrite) => post<TourMediaDTO>(`${base}/media`, input),
    updateMedia: (id: number, input: ConcertMediaWrite) => patch<TourMediaDTO>(`${base}/media/${encodeId(id)}`, input),
    deleteMedia: (id: number) => remove(`${base}/media/${encodeId(id)}`),
    replaceTourSources: (id: number, items: TourSourceInput[]) => put<TourSourceDTO[]>(`${base}/tours/${encodeId(id)}/sources`, { items }),

    listVenues: (query: ListQuery = {}) => get<ConcertPageDTO<VenueDTO>>(`${base}/venues`, query),
    getVenue: (id: number) => get<VenueDTO>(`${base}/venues/${encodeId(id)}`),
    createVenue: (input: VenueInput) => post<VenueDTO>(`${base}/venues`, input),
    updateVenue: (id: number, input: Partial<VenueInput>) => patch<VenueDTO>(`${base}/venues/${encodeId(id)}`, input),
    deleteVenue: (id: number) => remove(`${base}/venues/${encodeId(id)}`),

    listSongs: (query: ListQuery = {}) => get<ConcertPageDTO<SongDTO>>(`${base}/songs`, query),
    listSongProducers: (q?: string) => get<string[]>(`${base}/songs/producers`, q ? { q } : undefined),
    getSong: (id: number) => get<SongDTO>(`${base}/songs/${encodeId(id)}`),
    createSong: (input: SongInput) => post<SongDTO>(`${base}/songs`, input),
    updateSong: (id: number, input: Partial<SongInput>) => patch<SongDTO>(`${base}/songs/${encodeId(id)}`, input),
    deleteSong: (id: number) => remove(`${base}/songs/${encodeId(id)}`),
    getSongCallbooks: (id: number) => get<CallbookDTO[]>(`${base}/songs/${encodeId(id)}/callbooks`),
    updateCallbook: (id: number, input: CallbookPatch) => patch<CallbookDTO>(`${base}/callbooks/${encodeId(id)}`, input),

    listSources: (query: ListQuery = {}) => get<ConcertPageDTO<SourceDTO>>(`${base}/sources`, query),
    getSource: (id: number) => get<SourceDTO>(`${base}/sources/${encodeId(id)}`),
    createSource: (input: SourceInput) => post<SourceDTO>(`${base}/sources`, input),
    updateSource: (id: number, input: Partial<SourceInput>) => patch<SourceDTO>(`${base}/sources/${encodeId(id)}`, input),
    deleteSource: (id: number) => remove(`${base}/sources/${encodeId(id)}`),

    listEvents: (query: ListQuery = {}) => get<ConcertPageDTO<EventDTO>>(`${base}/events`, query),
    getEvent: (id: number) => get<EventDTO>(`${base}/events/${encodeId(id)}`),
    createEvent: (input: EventInput) => post<EventDTO>(`${base}/events`, input),
    updateEvent: (id: number, input: Partial<EventInput>) => patch<EventDTO>(`${base}/events/${encodeId(id)}`, input),
    deleteEvent: (id: number) => remove(`${base}/events/${encodeId(id)}`),
    getSetlist: (id: number) => get<SetlistItemDTO[]>(`${base}/events/${encodeId(id)}/setlist`),
    replaceSetlist: (id: number, items: SetlistItemInput[]) => put<SetlistItemDTO[]>(`${base}/events/${encodeId(id)}/setlist`, { items }),
  }

  return { concertAdminApi }
}

export const useConcertReadApi = () => {
  const { $api } = useHttp({ authenticated: false })
  const get = async <T>(path: string, query?: ListQuery) => unwrap(await $api<T | Envelope<T>>('/concerts/' + path, { query }))

  return {
    listSeries: (query: ListQuery) => get<ConcertPageDTO<PublicSeriesDTO>>('series', query),
    getSeries: (id: number) => get<PublicSeriesDTO>('series/' + encodeId(id)),
    listTours: (query: ListQuery) => get<ConcertPageDTO<PublicTourDTO>>('tours', query),
    getTour: (id: number) => get<Pick<TourDTO, 'name' | 'theme_song_id' | 'theme_song'>>('tours/' + encodeId(id)),
    listMedia: (query: ListQuery) => get<ConcertPageDTO<ConcertMediaDTO>>('media', query),
    listEvents: (query: ListQuery) => get<ConcertPageDTO<PublicEventDTO>>('events', query),
    getSetlist: (id: number) => get<PublicSetlistItemDTO[]>('events/' + encodeId(id) + '/setlist'),
    listVenues: (query: ListQuery) => get<ConcertPageDTO<PublicVenueDTO>>('venues', query),
    listSongs: (query: ListQuery) => get<ConcertPageDTO<PublicSongDTO>>('songs', query),
    getSong: (id: number) => get<Pick<SongDTO, 'id' | 'title'>>('songs/' + encodeId(id)),
    listSources: (query: ListQuery) => get<ConcertPageDTO<PublicSourceDTO>>('sources', query),
  }
}
