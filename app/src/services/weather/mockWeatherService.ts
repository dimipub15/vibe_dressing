import { WEATHERS } from '../../constants/catalog'
import type { WeatherSnapshot } from '../../types'
import type { WeatherService } from './WeatherService'

let selected: WeatherSnapshot = toSnapshot(WEATHERS[0])

function toSnapshot(w: (typeof WEATHERS)[number]): WeatherSnapshot {
  const hour = new Date().getHours()
  return { id: w.id, temp: w.temp, condition: w.condition, rain: w.rain, place: 'Mode démonstration', isDay: hour >= 7 && hour < 20 }
}

/**
 * Stand-in for OpenWeatherMap while no API key is configured. Screen 4 lets the
 * demo pick a scenario (sun / cloud / rain / cold); once a real key is added,
 * replace this file's export in services/weather/index.ts with an implementation
 * that calls api.openweathermap.org using geolocation + the stored city.
 */
export const mockWeatherService: WeatherService = {
  async getToday() {
    return selected
  },
}

export function setMockWeather(id: WeatherSnapshot['id']) {
  const w = WEATHERS.find((x) => x.id === id)
  if (w) selected = toSnapshot(w)
}
