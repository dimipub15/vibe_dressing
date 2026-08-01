import { appleCalendarProvider } from './appleCalendarProvider'
import { googleCalendarProvider } from './googleCalendarProvider'
import { microsoftCalendarProvider } from './microsoftCalendarProvider'
import type { CalendarProvider } from './CalendarProvider'

export const calendarProviders: CalendarProvider[] = [googleCalendarProvider, microsoftCalendarProvider, appleCalendarProvider]

export type { CalendarProvider }
