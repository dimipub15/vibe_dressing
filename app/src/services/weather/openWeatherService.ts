import type { WeatherId, WeatherSnapshot } from '../../types'
import type { WeatherService } from './WeatherService'

const API_KEY = import.meta.env.VITE_OPENWEATHERMAP_API_KEY
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather'
const GEOCODE_URL = 'https://api.openweathermap.org/geo/1.0/reverse'
const DEFAULT_CITY = 'Paris,FR'
const GEOLOCATION_TIMEOUT_MS = 6000

interface GeocodeResult {
  name: string
}

/**
 * The weather endpoint's `name` field is just the nearest station in OpenWeatherMap's
 * database (often a big neighbouring city, e.g. "Paris" for Suresnes/Puteaux) — the
 * free reverse-geocoding endpoint gives the actual commune name for the exact coordinates.
 */
async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon), limit: '1', appid: API_KEY })
    const res = await fetch(`${GEOCODE_URL}?${params}`)
    if (!res.ok) return null
    const data: GeocodeResult[] = await res.json()
    return data[0]?.name ?? null
  } catch {
    return null
  }
}

interface OwmResponse {
  name: string
  dt: number
  main: { temp: number }
  weather: { id: number; description: string }[]
  sys: { sunrise: number; sunset: number }
  coord: { lat: number; lon: number }
}

function getPosition(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      () => resolve(null),
      { timeout: GEOLOCATION_TIMEOUT_MS, maximumAge: 10 * 60 * 1000 },
    )
  })
}

/** Maps OpenWeatherMap's condition code + temperature to our 4 cosmetic sky themes. */
function toWeatherId(conditionCode: number, temp: number): WeatherId {
  const group = Math.floor(conditionCode / 100)
  if (group === 2 || group === 3 || group === 5 || group === 6) return 'rain' // storm, drizzle, rain, snow
  if (temp < 12) return 'cold'
  if (group === 8 && conditionCode !== 800) return 'cloud'
  return 'sun'
}

function isRainy(conditionCode: number): boolean {
  const group = Math.floor(conditionCode / 100)
  return group === 2 || group === 3 || group === 5 || group === 6
}

async function fetchWeather(params: URLSearchParams): Promise<WeatherSnapshot> {
  params.set('appid', API_KEY)
  params.set('units', 'metric')
  params.set('lang', 'fr')
  const res = await fetch(`${BASE_URL}?${params.toString()}`)
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.message || `Météo indisponible (${res.status})`)
  }
  const data: OwmResponse = await res.json()
  const code = data.weather[0]?.id ?? 800
  const temp = Math.round(data.main.temp)
  return {
    id: toWeatherId(code, temp),
    temp,
    condition: capitalize(data.weather[0]?.description ?? ''),
    rain: isRainy(code),
    place: data.name,
    isDay: data.dt >= data.sys.sunrise && data.dt < data.sys.sunset,
    lat: data.coord?.lat,
    lon: data.coord?.lon,
  }
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const openWeatherService: WeatherService = {
  async getToday(city) {
    if (!API_KEY) {
      throw new Error('Clé OpenWeatherMap manquante — ajoute VITE_OPENWEATHERMAP_API_KEY dans .env.local')
    }
    const position = await getPosition()
    if (position) {
      const { latitude, longitude } = position.coords
      const params = new URLSearchParams({ lat: String(latitude), lon: String(longitude) })
      const [snapshot, preciseName] = await Promise.all([fetchWeather(params), reverseGeocode(latitude, longitude)])
      return preciseName ? { ...snapshot, place: preciseName } : snapshot
    }
    const params = new URLSearchParams({ q: city?.trim() || DEFAULT_CITY })
    return fetchWeather(params)
  },
}
