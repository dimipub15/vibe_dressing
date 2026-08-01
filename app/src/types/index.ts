export type Category = 'haut' | 'bas' | 'robe' | 'chaussures' | 'veste' | 'accessoire'
export type Warmth = 'leger' | 'moyen' | 'chaud'
export type Style = 'decontracte' | 'chic' | 'sport' | 'travail' | 'smart'
export type ColorFamily = 'neutre' | 'bleu' | 'camel' | 'vert' | 'rose' | 'jaune' | 'rouge' | 'noir' | 'blanc'
export type MoodId = 'sport' | 'chic' | 'travail' | 'decontracte' | 'smart'
export type WeatherId = 'sun' | 'cloud' | 'rain' | 'cold'
export type AgendaImpact = 'none' | 'formal' | 'sport'
export type OutfitFeedback = 'liked' | 'disliked' | null

export interface UserProfile {
  id: string
  email: string
  firstName: string
  photoURL?: string | null
  city?: string | null
}

export interface ClothingItem {
  id: string
  userId: string
  name: string
  photo: string | null
  category: Category
  warmth: Warmth[]
  style: Style[]
  colorFamily: ColorFamily
  vivid: boolean
  swatch: string
  rainOk?: boolean
  createdAt: string
}

export interface WeatherSnapshot {
  id: WeatherId
  temp: number
  condition: string
  rain: boolean
  place?: string
  isDay: boolean
  lat?: number
  lon?: number
}

export interface AgendaEvent {
  id: string
  userId: string
  dateKey: string
  time: string
  title: string
  impact: AgendaImpact
  included: boolean
  /** Set when this event was also created in an external calendar, so edits can propagate there. */
  externalEventId?: string
  externalProvider?: CalendarProviderId
}

export interface DailyMood {
  id: string
  userId: string
  dateKey: string
  mood: MoodId
}

export interface OutfitPieceSnapshot {
  id: string
  name: string
  photo: string | null
  swatch: string
}

export interface Outfit {
  id: string
  userId: string
  pieceIds: string[]
  pieces: OutfitPieceSnapshot[]
  mood: MoodId
  weather: WeatherId
  temp: number
  createdAt: string
  feedback: OutfitFeedback
  worn: boolean
}

export type CalendarProviderId = 'google' | 'microsoft' | 'apple'

export interface CalendarEvent {
  id: string
  source: CalendarProviderId
  title: string
  start: string // ISO datetime, or date-only (YYYY-MM-DD) for all-day events
  end: string
  allDay: boolean
  location?: string
}
