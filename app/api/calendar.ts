import { useHttp, unwrap, type Envelope } from './http'

export type CalendarType = 'birthday' | 'concert' | 'ticket_deadline' | 'other'
export type CalendarStatus = 'active' | 'cancelled'
export interface CalendarInput {
  title: string
  description: string | null
  event_type: CalendarType
  start_date: string
  end_date: string
  all_day: boolean
  start_time: string | null
  end_time: string | null
  timezone: string
  recurrence: 'none' | 'yearly'
  status: CalendarStatus
  source_url: string | null
}
export interface CalendarEvent extends CalendarInput {
  id: number
  user_id: number | null
  concert_event_id: number | null
  created_at: string
  updated_at: string
}
export interface CalendarOccurrence extends CalendarEvent {
  event_id: number
  occurrence_start_date: string
  occurrence_end_date: string
}
interface GameRelease {
  catalog_id: number
  title: string
  release_date: string
  source_url: string
}
export interface GameReleaseOccurrence extends GameRelease {
  event_type: 'game_release'
  occurrence_start_date: string
  occurrence_end_date: string
  all_day: true
  status: 'active'
  recurrence: 'none'
  start_time: null
  end_time: null
  timezone: ''
}
export type DisplayOccurrence = CalendarOccurrence | GameReleaseOccurrence
export type CalendarFilter = CalendarType | 'game_release'
export const calendarTypes: Array<{ title: string; value: CalendarType }> = [
  { title: '生日', value: 'birthday' }, { title: '演出', value: 'concert' },
  { title: '抽票截止', value: 'ticket_deadline' }, { title: '其他', value: 'other' },
]
export const calendarFilters = [...calendarTypes, { title: '游戏发售', value: 'game_release' as const }]
export const calendarTypeLabel = (type: CalendarFilter) => calendarFilters.find(item => item.value === type)?.title ?? '其他'

export function useCalendarApi() {
  const { $api } = useHttp()
  return {
    async gameReleases(query: { date_from: string; date_to: string }): Promise<GameReleaseOccurrence[]> {
      const { items } = unwrap(await $api<Envelope<{ items: GameRelease[] }>>('/personal/calendar/game-releases', { query }))
      return items.map(game => ({
        ...game,
        event_type: 'game_release',
        occurrence_start_date: game.release_date,
        occurrence_end_date: game.release_date,
        all_day: true,
        status: 'active',
        recurrence: 'none',
        start_time: null,
        end_time: null,
        timezone: '',
      }))
    },
    async occurrences(query: { date_from: string; date_to: string; event_type?: CalendarType; status: CalendarStatus }, admin: boolean) {
      return unwrap(await $api<Envelope<{ items: CalendarOccurrence[] }>>(`${admin ? '/admin' : ''}/calendar/occurrences`, { query }))
    },
    async detail(id: number, admin: boolean) {
      return unwrap(await $api<Envelope<CalendarEvent>>(`${admin ? '/admin' : ''}/calendar/events/${id}`))
    },
    async sync() {
      return $api<{ completed: true; birthday_updated: number; concert_updated: number; game_release_updated: number }>('/admin/calendar/sync', { method: 'POST' })
    },
    async update() {
      return $api<{ completed: true; concert_updated: number; game_release_updated: number }>('/admin/calendar/update', { method: 'POST' })
    },
    async save(input: CalendarInput, id?: number) {
      return unwrap(await $api<Envelope<CalendarEvent>>(`/admin/calendar/events${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: input }))
    },
    async status(id: number, status: CalendarStatus) {
      return unwrap(await $api<Envelope<CalendarEvent>>(`/admin/calendar/events/${id}`, { method: 'PATCH', body: { status } }))
    },
    async remove(id: number) {
      return unwrap(await $api<Envelope<{ id: number }>>(`/admin/calendar/events/${id}`, { method: 'DELETE' }))
    },
  }
}
