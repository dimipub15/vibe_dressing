const API_KEY = import.meta.env.VITE_PEXELS_API_KEY
const CACHE_KEY_PREFIX = 'vibe:cityPhotos:'
const PER_PAGE = 80 // Pexels' max per request
const PAGES_TO_FETCH = 2 // up to 160 photos per city+period — a 1-per-minute rotation rarely repeats within a session

interface PexelsPhoto {
  src: { large2x: string; large: string }
}
interface PexelsSearchResponse {
  photos: PexelsPhoto[]
}

async function search(query: string, page: number): Promise<string[]> {
  const params = new URLSearchParams({ query, per_page: String(PER_PAGE), page: String(page), orientation: 'landscape' })
  const res = await fetch(`https://api.pexels.com/v1/search?${params}`, {
    headers: { Authorization: API_KEY },
  })
  if (!res.ok) return []
  const data: PexelsSearchResponse = await res.json()
  return data.photos.map((p) => p.src.large2x ?? p.src.large).filter(Boolean)
}

async function searchMultiPage(query: string): Promise<string[]> {
  const pages = await Promise.all(Array.from({ length: PAGES_TO_FETCH }, (_, i) => search(query, i + 1)))
  return Array.from(new Set(pages.flat()))
}

/**
 * A rotating set of "hero photos" for a city, à la Yahoo Weather's Flickr backgrounds.
 * Cached in sessionStorage per city+period so it doesn't refetch on every weather refresh.
 * Returns [] (never throws) so a missing key or failed lookup just falls back to the plain gradient.
 */
export async function getCityPhotos(city: string, isDay: boolean): Promise<string[]> {
  if (!API_KEY || !city.trim()) return []

  const period = isDay ? 'day' : 'night'
  const cacheKey = `${CACHE_KEY_PREFIX}${city.trim().toLowerCase()}:${period}`
  const cached = sessionStorage.getItem(cacheKey)
  if (cached) return JSON.parse(cached)

  try {
    const periodTerm = isDay ? 'daytime' : 'night'
    // Specific query first (real, time-of-day-matched city photos); if that comes up short, widen the search.
    let photos = await searchMultiPage(`${city} skyline cityscape ${periodTerm}`)
    if (photos.length < 15) photos = await searchMultiPage(`${city} ${periodTerm}`)
    if (photos.length === 0) photos = await searchMultiPage(city)
    sessionStorage.setItem(cacheKey, JSON.stringify(photos))
    return photos
  } catch {
    return []
  }
}
