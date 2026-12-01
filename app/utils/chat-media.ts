import type { ChatPresentation } from '@/api/chat'
import { mediaResourceLink } from '@/utils/concert-admin'

export function chatMediaAutoOpenUrl(presentations: readonly ChatPresentation[]) {
  let selected: { mediaId: number; url: string } | undefined
  for (const presentation of presentations) {
    if (presentation.kind !== 'tour_media' || presentation.auto_open !== 1) continue
    if (presentation.media.length !== 1) return
    const [item] = presentation.media
    if (!item) return
    const url = mediaResourceLink(item.resource_url)
    if (!url || (selected && (selected.mediaId !== item.media_id || selected.url !== url))) return
    selected = { mediaId: item.media_id, url }
  }
  return selected?.url
}
