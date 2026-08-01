import type { AgendaEvent } from '../../types'
import { guessImpact } from '../../utils/impactHeuristic'
import { todayKey } from '../../utils/date'
import { calendarProviders } from './index'

/** AgendaEvent whose id is prefixed with the provider (e.g. "google:abc123") — not a Firestore doc. */
export function isCalendarSourced(event: AgendaEvent): boolean {
  return event.id.startsWith('google:') || event.id.startsWith('microsoft:')
}

function toTimeLabel(iso: string, allDay: boolean): string {
  if (allDay) return 'Jour'
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Pulls today's events from every connected calendar provider and shapes them like manual AgendaEvents. */
export async function getCalendarAgendaForToday(userId: string): Promise<AgendaEvent[]> {
  const dateKey = todayKey()
  const connected = calendarProviders.filter((p) => p.isConnected())
  if (connected.length === 0) return []

  const results = await Promise.allSettled(connected.map((p) => p.listUpcomingEvents(1)))
  const events: AgendaEvent[] = []
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled') return
    const provider = connected[i]
    r.value
      .filter((e) => e.start.slice(0, 10) === dateKey)
      .forEach((e) => {
        events.push({
          id: `${provider.id}:${e.id}`,
          userId,
          dateKey,
          time: toTimeLabel(e.start, e.allDay),
          title: e.title,
          impact: guessImpact(e.title),
          included: true,
        })
      })
  })
  return events.sort((a, b) => a.time.localeCompare(b.time))
}
