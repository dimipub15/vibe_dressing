import type { WeatherSnapshot } from '../../types'

export interface WeatherService {
  /** Returns today's weather. Mock implementation lets the demo pick a scenario manually. */
  getToday(city?: string | null): Promise<WeatherSnapshot>
}
