import { ApiError, useHttp, unwrap, type Envelope, getToken } from './http'

export interface ConversationDTO {
  id: number
  name: string
  display_name: string
  avatar: string
  thread_id?: string
  proactive_enabled: boolean
}

export interface EmotionValuesDTO {
  valence: number
  energy: number
  affection: number
  curiosity: number
  excitement: number
}

export type EmotionCategoryDTO = 'shared_joy' | 'user_distress' | 'warm_interaction'
  | 'music_engagement' | 'novel_topic' | 'criticism' | 'hostility'

export type EmotionOverviewDTO = { status: 'paused' } | {
  status: 'active'
  current: EmotionValuesDTO
  asOf: string
  source: 'baseline' | 'saved'
  timeline: { appliedAt: string; categories: EmotionCategoryDTO[]; delta: EmotionValuesDTO }[]
}

export interface VenuePresentation {
  kind: 'tour_location'
  tour: { tour_id: number; name: string }
  venues: VenuePresentationItem[]
}

export interface VenuePresentationItem {
  venue_id: number
  name: string
  city: string
  country_code: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  events: { local_date: string | null; local_start_time: string | null }[]
}

export interface TourMediaPresentationItem {
  media_id: number
  event_id: number
  event_name: string
  event_date: string | null
  source: 'BD' | 'TV'
  platform: 'emby' | 'bilibili'
  resource_url: string | null
}

export interface TourMediaPresentation {
  kind: 'tour_media'
  tour: { tour_id: number; name: string }
  media: TourMediaPresentationItem[]
  auto_open?: 1
}

export type ChatPresentation = VenuePresentation | TourMediaPresentation

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNullableString(value: unknown): boolean {
  return value === null || typeof value === 'string'
}

function isId(value: unknown): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function isCoordinate(value: unknown, limit: number): boolean {
  return value === null || (typeof value === 'number' && Math.abs(value) <= limit)
}

function parseVenuePresentation(value: unknown): VenuePresentation | undefined {
  if (!isRecord(value) || value.kind !== 'tour_location' || !isRecord(value.tour)
    || !isId(value.tour.tour_id) || typeof value.tour.name !== 'string' || !Array.isArray(value.venues)
    || !value.venues.length) return
  if (!value.venues.every(venue => isRecord(venue) && isId(venue.venue_id)
    && typeof venue.name === 'string' && typeof venue.city === 'string'
    && isNullableString(venue.country_code) && isNullableString(venue.address)
    && isCoordinate(venue.latitude, 90) && isCoordinate(venue.longitude, 180)
    && Array.isArray(venue.events) && venue.events.every(event => isRecord(event)
      && isNullableString(event.local_date) && isNullableString(event.local_start_time)))) return
  return value as unknown as VenuePresentation
}

function parsePresentation(value: unknown): ChatPresentation | undefined {
  if (!isRecord(value) || value.kind !== 'tour_media') return parseVenuePresentation(value)
  if (!isRecord(value.tour) || !isId(value.tour.tour_id) || typeof value.tour.name !== 'string'
    || (value.auto_open !== undefined && value.auto_open !== 1) || !Array.isArray(value.media) || !value.media.length
    || !value.media.every(item => isRecord(item) && isId(item.media_id) && isId(item.event_id)
      && typeof item.event_name === 'string' && isNullableString(item.event_date) && isNullableString(item.resource_url)
      && (item.source === 'BD' || item.source === 'TV') && (item.platform === 'emby' || item.platform === 'bilibili'))) return
  return value as unknown as TourMediaPresentation
}

export interface MessageDTO {
  id: string
  role: 'user' | 'assistant' | 'signal'
  content: string
  createdAt: string
  sources: MessageSourceDTO[]
  presentations: ChatPresentation[]
  attachments?: ChatImageAttachmentDTO[]
}

export interface ChatImageAttachmentDTO {
  url: string
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
}

export interface MessageSourceDTO {
  id: string
  title: string
  url: string
}

export interface MessagePaginationDTO {
  page: number
  page_size: number
  total: number
  has_more: boolean
}

export interface ActiveRunUserMessageDTO {
  id: string
  role: 'user'
  content: string
  createdAt: string
  attachments?: ChatImageAttachmentDTO[]
}

export interface ActiveRunDTO {
  run_id: string
  status: 'running'
  started_at: string
  user_message: ActiveRunUserMessageDTO
}

export interface QueryMessagesDTO {
  messages: MessageDTO[]
  active_run: ActiveRunDTO | null
  pagination: MessagePaginationDTO
}

export interface SendMessageReq {
  content: string
  agentId: string
  threadId?: string
  imageUrls?: string[]
}

export interface SendMessageDTO {
  thread_id: string
  run_id: string
  status: 'running'
  user_message: ActiveRunUserMessageDTO
}

export interface UpdateProactiveReq {
  agentId: string
  enabled: boolean
  intervalMinutes?: number
  cooldownMinutes?: number
  allowedWindow?: ProactiveAllowedWindow | null
}

export interface ProactiveAllowedWindow {
  start: string
  end: string
}

export interface ProactiveSettingsDTO {
  agentId: string
  enabled: boolean
  intervalMinutes: number
  cooldownMinutes: number
  allowedWindow: ProactiveAllowedWindow | null
  jobId: number | null
  nextRunAt: string | null
}

export interface CreateThreadDTO {
  thread_id: string
}

export interface ChatRunMessageStartEvent {
  type: 'message_start'
  run_id: string
  message_id: string
}

export interface ChatRunTextEvent {
  type: 'text'
  run_id: string
  message_id: string
  content: string
}

export interface ChatRunSourceEvent {
  type: 'source'
  run_id: string
  message_id: string
  source_id: string
  title: string
  url: string
}

export interface ChatRunToolCallEvent {
  type: 'tool_call'
  run_id: string
  message_id: string
  tool_call_id: string
  tool_name: string
}

export interface ChatRunToolResultEvent {
  type: 'tool_result'
  run_id: string
  message_id: string
  tool_call_id: string
  tool_name: string
  is_error: boolean
}

export interface ChatRunDoneEvent {
  type: 'done'
  run_id: string
}

export interface ChatRunErrorEvent {
  type: 'error'
  run_id: string
  message: string
}

export type ChatRunStreamEvent =
  | ChatRunMessageStartEvent
  | ChatRunTextEvent
  | ChatRunSourceEvent
  | { type: 'presentation'; run_id: string; message_id: string; presentation: ChatPresentation }
  | ChatRunToolCallEvent
  | ChatRunToolResultEvent
  | ChatRunDoneEvent
  | ChatRunErrorEvent

export const useChatApi = () => {
  const { $api } = useHttp()

  const chatApi = {
    async getEmotionOverview(signal?: AbortSignal): Promise<EmotionOverviewDTO> {
      const response = await $api<Envelope<EmotionOverviewDTO>>('/chatbox/emotion', { signal })
      return unwrap(response)
    },
    async getConversations(): Promise<ConversationDTO[]> {
      const resp = await $api<ConversationDTO[] | Envelope<ConversationDTO[]>>('/chatbox/queryConversations', {
        method: 'GET',
      })
      return unwrap(resp)
    },

    async getMessages(threadId: string, page = 0, pageSize = 20): Promise<QueryMessagesDTO> {
      type QueryMessagesWireDTO = Omit<QueryMessagesDTO, 'messages'> & {
        messages: Array<Omit<MessageDTO, 'sources' | 'presentations'> & { sources?: MessageSourceDTO[]; presentations?: unknown[] }>
      }
      const resp = await $api<QueryMessagesWireDTO | Envelope<QueryMessagesWireDTO>>(`/chatbox/queryMessages/${encodeURIComponent(threadId)}`, {
        method: 'GET',
        query: {
          page,
          page_size: pageSize,
        },
      })
      const result = unwrap(resp)
      return {
        ...result,
        messages: result.messages.map(message => ({
          ...message,
          sources: Array.isArray(message.sources) ? message.sources : [],
          presentations: Array.isArray(message.presentations)
            ? message.presentations.map(parsePresentation).filter(value => value !== undefined)
            : [],
        })),
      }
    },

    async getVenueMapImage(venueId: number): Promise<string> {
      const response = await $api<Envelope<{ venue_id: number; image_url: string }>>(
        '/chatbox/venues/' + venueId + '/map-image', { method: 'POST' },
      )
      const data = unwrap(response)
      const url = new URL(data.image_url)
      if (data.venue_id !== venueId || url.protocol !== 'https:' || url.username || url.password) {
        throw new Error('Invalid venue map response')
      }
      return url.href
    },

    async createThread(agentName: string): Promise<CreateThreadDTO> {
      const resp = await $api<CreateThreadDTO | Envelope<CreateThreadDTO>>('/chatbox/createThread', {
        method: 'POST',
        body: { agentName },
      })
      return unwrap(resp)
    },

    async getProactiveSettings(agentId: string, signal?: AbortSignal): Promise<ProactiveSettingsDTO> {
      const resp = await $api<ProactiveSettingsDTO | Envelope<ProactiveSettingsDTO>>('/chatbox/proactive', {
        query: { agentId },
        signal,
      })
      return unwrap(resp)
    },

    async updateProactive(req: UpdateProactiveReq): Promise<ProactiveSettingsDTO> {
      const resp = await $api<ProactiveSettingsDTO | Envelope<ProactiveSettingsDTO>>('/chatbox/proactive', {
        method: 'POST',
        body: req,
      })
      return unwrap(resp)
    },

    async sendMessage(data: SendMessageReq): Promise<SendMessageDTO> {
      const resp = await $api<SendMessageDTO | Envelope<SendMessageDTO>>('/chatbox/sendMessage', {
        method: 'POST',
        body: data,
      })
      return unwrap(resp)
    },

    async streamRun(runId: string, onEvent: (event: ChatRunStreamEvent) => void, signal?: AbortSignal): Promise<void> {
      const runtimeConfig = useRuntimeConfig()
      const baseURL = runtimeConfig.public.apiUrl ?? ''

      const headers: Record<string, string> = {
        Accept: 'text/event-stream',
      }
      const token = getToken()
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const resp = await fetch(`${baseURL}/chatbox/runs/${encodeURIComponent(runId)}/stream`, {
        method: 'GET',
        headers,
        signal,
      })

      if (!resp.ok) {
        let message = `HTTP ${resp.status}`
        let data: unknown
        try {
          data = await resp.clone().json()
          if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
            message = data.message
          }
        } catch {
          // 非 JSON 错误响应保留 HTTP 状态信息
        }
        throw new ApiError(message, resp.status, data)
      }
      if (!resp.body) {
        throw new ApiError('响应内容为空', resp.status)
      }

      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let eventName = ''
      let eventData: string[] = []
      let streamDone = false

      const requireString = (event: Record<string, unknown>, field: string, payload: unknown) => {
        const value = event[field]
        if (typeof value !== 'string' || !value.trim()) {
          throw new ApiError(`回复流字段 ${field} 格式错误`, resp.status, payload)
        }
        return value
      }

      const dispatchEvent = () => {
        const currentEventName = eventName
        const chunk = eventData.join('\n')
        eventName = ''
        eventData = []

        if (!currentEventName && !chunk) return
        if (currentEventName === 'ping') return
        if (!['message_start', 'text', 'source', 'presentation', 'tool_call', 'tool_result', 'done', 'error'].includes(currentEventName)) return

        let payload: unknown
        try {
          payload = JSON.parse(chunk)
        } catch {
          throw new ApiError('回复流数据格式错误', resp.status, chunk)
        }

        if (!payload || typeof payload !== 'object') {
          throw new ApiError('回复流数据格式错误', resp.status, payload)
        }

        const event = payload as Record<string, unknown>
        // Older backends emit a bare presentation, which has no message association.
        if (currentEventName === 'presentation' && event.run_id === undefined) return
        const eventRunId = requireString(event, 'run_id', payload)
        if (eventRunId !== runId) {
          throw new ApiError('回复流运行标识不匹配', resp.status, payload)
        }

        switch (currentEventName) {
          case 'message_start':
            onEvent({
              type: currentEventName,
              run_id: eventRunId,
              message_id: requireString(event, 'message_id', payload),
            })
            break
          case 'text':
            if (typeof event.content !== 'string') {
              throw new ApiError('回复流文本内容格式错误', resp.status, payload)
            }
            onEvent({
              type: currentEventName,
              run_id: eventRunId,
              message_id: requireString(event, 'message_id', payload),
              content: event.content,
            })
            break
          case 'presentation': {
            const presentation = parsePresentation(event.presentation)
            if (presentation) onEvent({
              type: currentEventName,
              run_id: eventRunId,
              message_id: requireString(event, 'message_id', payload),
              presentation,
            })
            break
          }
          case 'source':
            onEvent({
              type: currentEventName,
              run_id: eventRunId,
              message_id: requireString(event, 'message_id', payload),
              source_id: requireString(event, 'source_id', payload),
              title: requireString(event, 'title', payload),
              url: requireString(event, 'url', payload),
            })
            break
          case 'tool_call':
            onEvent({
              type: currentEventName,
              run_id: eventRunId,
              message_id: requireString(event, 'message_id', payload),
              tool_call_id: requireString(event, 'tool_call_id', payload),
              tool_name: requireString(event, 'tool_name', payload),
            })
            break
          case 'tool_result':
            if (typeof event.is_error !== 'boolean') {
              throw new ApiError('回复流工具结果格式错误', resp.status, payload)
            }
            onEvent({
              type: currentEventName,
              run_id: eventRunId,
              message_id: requireString(event, 'message_id', payload),
              tool_call_id: requireString(event, 'tool_call_id', payload),
              tool_name: requireString(event, 'tool_name', payload),
              is_error: event.is_error,
            })
            break
          case 'done':
            onEvent({ type: currentEventName, run_id: eventRunId })
            streamDone = true
            break
          case 'error': {
            const message = requireString(event, 'message', payload)
            onEvent({ type: currentEventName, run_id: eventRunId, message })
            streamDone = true
            break
          }
        }
      }

      const processLine = (part: string) => {
        let line = part
        // 去除 CRLF 的 \r
        if (line.endsWith('\r')) line = line.slice(0, -1)

        if (line.startsWith('event:')) {
          eventName = line.slice(6)
          if (eventName.startsWith(' ')) eventName = eventName.slice(1)
          return
        }
        // 跳过其余 SSE 控制行（id/retry/comment）
        if (/^(id|retry):/i.test(line) || line.startsWith(':')) return
        // 空行表示当前 SSE 事件结束
        if (line === '') {
          dispatchEvent()
          return
        }

        if (line.startsWith('data:')) {
          let chunk = line.slice(5)
          // SSE 规范：data: 后有一个可选空格
          if (chunk.startsWith(' ')) chunk = chunk.slice(1)
          eventData.push(chunk)
        }
      }

      for (; !streamDone;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        // 按行处理，保留不完整的行在 buffer 中
        const parts = buffer.split('\n')
        buffer = parts.pop() || ''

        for (const part of parts) {
          processLine(part)
          if (streamDone) break
        }
      }

      if (streamDone) {
        await reader.cancel()
        return
      }

      // 解码并处理最后一条未以换行符结尾的数据
      buffer += decoder.decode()
      if (buffer) processLine(buffer)
      dispatchEvent()
    },
  }

  return {
    chatApi,
  }
}
