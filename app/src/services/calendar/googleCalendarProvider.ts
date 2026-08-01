import type { CalendarEvent } from '../../types'
import type { CalendarProvider, NewCalendarEvent } from './CalendarProvider'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
// Read + write: readonly isn't enough once the app creates events from Vibe back into Google Agenda.
const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const TOKEN_KEY = 'vibe:google:accessToken'
const TOKEN_EXPIRY_KEY = 'vibe:google:accessTokenExpiry'

interface TokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void
}
interface TokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (resp: TokenResponse) => void
          }) => TokenClient
        }
      }
    }
  }
}

let gisLoadPromise: Promise<void> | null = null
function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisLoadPromise) return gisLoadPromise
  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Impossible de charger Google Identity Services.'))
    document.head.appendChild(script)
  })
  return gisLoadPromise
}

function getStoredAccessToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const expiry = Number(sessionStorage.getItem(TOKEN_EXPIRY_KEY) ?? 0)
  if (!token || Date.now() > expiry) return null
  return token
}

function storeAccessToken(token: string, expiresInSeconds: number) {
  sessionStorage.setItem(TOKEN_KEY, token)
  sessionStorage.setItem(TOKEN_EXPIRY_KEY, String(Date.now() + expiresInSeconds * 1000 - 60_000))
}

interface GCalApiEvent {
  id: string
  summary?: string
  location?: string
  start: { date?: string; dateTime?: string }
  end: { date?: string; dateTime?: string }
}

async function requestAccessToken(): Promise<string> {
  if (!CLIENT_ID) {
    throw new Error('Client ID Google manquant — ajoute VITE_GOOGLE_CLIENT_ID dans .env.local')
  }
  await loadGis()
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error('Connexion à Google Agenda refusée ou annulée.'))
          return
        }
        storeAccessToken(resp.access_token, resp.expires_in ?? 3600)
        resolve(resp.access_token)
      },
    })
    client.requestAccessToken({ prompt: 'consent' })
  })
}

export const googleCalendarProvider: CalendarProvider = {
  id: 'google',
  label: 'Google Agenda',
  icon: '🔴',

  isConnected() {
    return getStoredAccessToken() !== null
  },

  async connect() {
    await requestAccessToken()
  },

  disconnect() {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_EXPIRY_KEY)
  },

  async listUpcomingEvents(days = 14) {
    const token = getStoredAccessToken()
    if (!token) throw new Error('Google Agenda non connecté.')
    const timeMin = new Date().toISOString()
    const timeMax = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '25',
    })
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) {
      if (res.status === 401) this.disconnect()
      const body = await res.json().catch(() => null)
      throw new Error(body?.error?.message || `Google Agenda indisponible (${res.status})`)
    }
    const data: { items?: GCalApiEvent[] } = await res.json()
    return (data.items ?? []).map(
      (e): CalendarEvent => ({
        id: e.id,
        source: 'google',
        title: e.summary || '(Sans titre)',
        start: e.start.dateTime ?? e.start.date ?? '',
        end: e.end.dateTime ?? e.end.date ?? '',
        allDay: !e.start.dateTime,
        location: e.location,
      }),
    )
  },

  async createEvent(event: NewCalendarEvent) {
    const token = getStoredAccessToken()
    if (!token) throw new Error('Google Agenda non connecté.')
    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: event.title,
        start: { dateTime: event.start.toISOString() },
        end: { dateTime: event.end.toISOString() },
      }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      throw new Error(body?.error?.message || `Impossible de créer l'événement (${res.status})`)
    }
    const created: { id: string } = await res.json()
    return created.id
  },

  async updateEvent(eventId: string, patch: Partial<NewCalendarEvent>) {
    const token = getStoredAccessToken()
    if (!token) throw new Error('Google Agenda non connecté.')
    const body: Record<string, unknown> = {}
    if (patch.title !== undefined) body.summary = patch.title
    if (patch.start !== undefined) body.start = { dateTime: patch.start.toISOString() }
    if (patch.end !== undefined) body.end = { dateTime: patch.end.toISOString() }
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const resBody = await res.json().catch(() => null)
      throw new Error(resBody?.error?.message || `Impossible de modifier l'événement (${res.status})`)
    }
  },
}
