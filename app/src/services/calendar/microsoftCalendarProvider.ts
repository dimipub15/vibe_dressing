import type { CalendarEvent } from '../../types'
import type { CalendarProvider } from './CalendarProvider'
import { ensureMsalReady, getActiveAccount, msalInstance } from './msalConfig'

const SCOPES = ['Calendars.Read']

interface GraphEvent {
  id: string
  subject?: string
  location?: { displayName?: string }
  isAllDay?: boolean
  start: { dateTime: string }
  end: { dateTime: string }
}

async function getAccessToken(interactive: boolean): Promise<string> {
  await ensureMsalReady()
  const account = getActiveAccount()
  if (account) {
    try {
      const result = await msalInstance.acquireTokenSilent({ scopes: SCOPES, account })
      return result.accessToken
    } catch {
      // falls through to interactive flow below
    }
  }
  if (!interactive) throw new Error('Outlook non connecté.')
  const result = await msalInstance.loginPopup({ scopes: SCOPES })
  return result.accessToken
}

export const microsoftCalendarProvider: CalendarProvider = {
  id: 'microsoft',
  label: 'Outlook',
  icon: '🔵',

  isConnected() {
    return getActiveAccount() !== null
  },

  async connect() {
    if (!import.meta.env.VITE_MS_CLIENT_ID) {
      throw new Error('Client ID Microsoft manquant — ajoute VITE_MS_CLIENT_ID dans .env.local')
    }
    await getAccessToken(true)
  },

  disconnect() {
    const account = getActiveAccount()
    if (account) msalInstance.setActiveAccount(null)
    // MSAL keeps cached accounts in sessionStorage under its own keys; clearing here just
    // forgets the active pointer for our purposes (sessionStorage is cleared when the tab closes).
  },

  async listUpcomingEvents(days = 14) {
    const token = await getAccessToken(false)
    const start = new Date().toISOString()
    const end = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    const params = new URLSearchParams({
      startDateTime: start,
      endDateTime: end,
      $orderby: 'start/dateTime',
      $top: '25',
    })
    const res = await fetch(`https://graph.microsoft.com/v1.0/me/calendarView?${params}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Prefer: 'outlook.timezone="UTC"',
      },
    })
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      throw new Error(body?.error?.message || `Outlook indisponible (${res.status})`)
    }
    const data: { value?: GraphEvent[] } = await res.json()
    return (data.value ?? []).map(
      (e): CalendarEvent => ({
        id: e.id,
        source: 'microsoft',
        title: e.subject || '(Sans titre)',
        start: e.isAllDay ? e.start.dateTime.slice(0, 10) : `${e.start.dateTime}Z`,
        end: e.isAllDay ? e.end.dateTime.slice(0, 10) : `${e.end.dateTime}Z`,
        allDay: !!e.isAllDay,
        location: e.location?.displayName,
      }),
    )
  },
}
