import type { CalendarEvent } from '../../types'
import type { CalendarProvider } from './CalendarProvider'
import { parseIcs } from './icsParser'

const URL_KEY = 'vibe:apple:icsUrl'
// iCloud's published-calendar endpoint doesn't send Access-Control-Allow-Origin, so a direct
// browser fetch is blocked by CORS. There's no backend in this app to proxy it server-side, so we
// fall back to a public CORS-unblocking relay. Calendar data passes through that third party —
// acceptable for a read-only hobby MVP, but worth knowing if this ever handles sensitive calendars.
const CORS_FALLBACK = (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`

function normalizeUrl(input: string): string {
  const trimmed = input.trim()
  if (trimmed.startsWith('webcal://')) return 'https://' + trimmed.slice('webcal://'.length)
  return trimmed
}

function getStoredUrl(): string | null {
  return localStorage.getItem(URL_KEY)
}

async function fetchIcs(url: string): Promise<string> {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    return await res.text()
  } catch {
    const res = await fetch(CORS_FALLBACK(url))
    if (!res.ok) throw new Error(`Calendrier iCloud inaccessible (${res.status})`)
    return await res.text()
  }
}

export const appleCalendarProvider: CalendarProvider = {
  id: 'apple',
  label: 'Calendrier Apple',
  icon: '⚪',

  isConnected() {
    return getStoredUrl() !== null
  },

  async connect(input?: string) {
    if (!input || !input.trim()) {
      throw new Error('Colle le lien de partage public de ton calendrier iCloud.')
    }
    const url = normalizeUrl(input)
    // Validate immediately so a bad/private link fails at connect time, not on the agenda screen.
    await fetchIcs(url)
    localStorage.setItem(URL_KEY, url)
  },

  disconnect() {
    localStorage.removeItem(URL_KEY)
  },

  async listUpcomingEvents(days = 14) {
    const url = getStoredUrl()
    if (!url) throw new Error('Calendrier Apple non connecté.')
    const raw = await fetchIcs(url)
    const parsed = parseIcs(raw)

    const now = Date.now()
    const horizon = now + days * 24 * 60 * 60 * 1000
    return parsed
      .filter((e) => {
        const t = new Date(e.start).getTime()
        return !Number.isNaN(t) && t >= now - 24 * 60 * 60 * 1000 && t <= horizon
      })
      .map(
        (e): CalendarEvent => ({
          id: e.uid,
          source: 'apple',
          title: e.title,
          start: e.start,
          end: e.end,
          allDay: e.allDay,
        }),
      )
  },
}
