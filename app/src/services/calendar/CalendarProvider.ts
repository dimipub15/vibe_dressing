import type { CalendarEvent, CalendarProviderId } from '../../types'

export interface NewCalendarEvent {
  title: string
  start: Date
  end: Date
}

/** Contract every calendar integration implements — Agenda screen merges events across all connected providers. */
export interface CalendarProvider {
  id: CalendarProviderId
  label: string
  icon: string
  isConnected(): boolean
  /** Most providers ignore the argument (OAuth popup instead). Apple uses it for the ICS share-link URL. */
  connect(input?: string): Promise<void>
  disconnect(): void
  listUpcomingEvents(days?: number): Promise<CalendarEvent[]>
  /** Optional: providers that only support read access (or aren't wired for writes yet) omit these. Returns the created event's id. */
  createEvent?(event: NewCalendarEvent): Promise<string>
  updateEvent?(eventId: string, patch: Partial<NewCalendarEvent>): Promise<void>
}
