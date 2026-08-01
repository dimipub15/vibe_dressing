import { moodOf } from '../../constants/catalog'
import type { AgendaEvent, ClothingItem, MoodId, Style, Warmth, WeatherSnapshot } from '../../types'

/** Section 5 des specs — "le cerveau de l'app" : des règles simples, pas d'IA. */

/** Warmth/style are multi-select (ClothingItem[].warmth/style are arrays) — this also tolerates
 *  older single-value data saved before that change, so existing catalogued items keep working. */
function asArray<T>(v: T | T[]): T[] {
  return Array.isArray(v) ? v : [v]
}

export function warmthAllowed(temp: number): Warmth[] {
  if (temp < 12) return ['chaud', 'moyen']
  if (temp <= 20) return ['moyen', 'chaud', 'leger']
  return ['leger', 'moyen']
}

export function activeImpacts(agenda: AgendaEvent[]) {
  return agenda.filter((e) => e.included && e.impact !== 'none')
}

export function effectiveStyles(moodId: MoodId, agenda: AgendaEvent[]) {
  const mood = moodOf(moodId)
  const formal = activeImpacts(agenda).some((e) => e.impact === 'formal')
  if (formal) {
    return { styles: ['chic', 'travail'] as Style[], neutral: mood.neutral, formal: true }
  }
  return { styles: mood.styles, neutral: mood.neutral, formal: false }
}

function filterByMood(items: ClothingItem[], moodId: MoodId, agenda: AgendaEvent[]) {
  const eff = effectiveStyles(moodId, agenda)
  let out = items.filter((i) => asArray(i.style).some((s) => eff.styles.includes(s)))
  if (eff.neutral) out = out.filter((i) => !i.vivid)
  if (out.length === 0) out = items
  return out
}

function colorCount(pieces: ClothingItem[]) {
  return new Set(pieces.map((p) => p.colorFamily)).size
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function buildOutfit(
  weather: WeatherSnapshot,
  moodId: MoodId,
  agenda: AgendaEvent[],
  excludeKeys: Set<string>,
  wardrobe: ClothingItem[],
): ClothingItem[] | null {
  const warms = warmthAllowed(weather.temp)
  let pool = wardrobe.filter((i) => asArray(i.warmth).some((w) => warms.includes(w)))
  if (weather.rain) pool = pool.filter((i) => i.category !== 'chaussures' || i.rainOk !== false)
  pool = filterByMood(pool, moodId, agenda)

  const tops = pool.filter((i) => i.category === 'haut')
  const bottoms = pool.filter((i) => i.category === 'bas')
  const dresses = pool.filter((i) => i.category === 'robe')
  let shoes = pool.filter((i) => i.category === 'chaussures')
  if (shoes.length === 0) {
    shoes = wardrobe.filter((i) => i.category === 'chaussures' && (!weather.rain || i.rainOk !== false))
  }
  const jackets = wardrobe.filter((i) => i.category === 'veste')
  const mood = moodOf(moodId)

  for (let attempt = 0; attempt < 50; attempt++) {
    const pieces: ClothingItem[] = []
    const useDress = dresses.length > 0 && (bottoms.length === 0 || tops.length === 0 || Math.random() < 0.35)
    if (useDress) {
      pieces.push(pick(dresses))
    } else {
      if (tops.length === 0 || bottoms.length === 0) continue
      pieces.push(pick(tops), pick(bottoms))
    }
    if (shoes.length > 0) pieces.push(pick(shoes))
    if (weather.temp < 12 && jackets.length > 0) {
      const jk = jackets.filter((j) => (mood.neutral ? !j.vivid : true))
      if (jk.length > 0) pieces.push(pick(jk))
    }
    if (colorCount(pieces) > 3) continue
    const key = pieces
      .map((p) => p.id)
      .sort()
      .join('|')
    if (excludeKeys.has(key)) continue
    excludeKeys.add(key)
    return pieces
  }
  return null
}

export function generateOutfits(
  weather: WeatherSnapshot,
  moodId: MoodId,
  agenda: AgendaEvent[],
  wardrobe: ClothingItem[],
  recentKeys: Set<string>,
  count = 3,
): ClothingItem[][] {
  const excludeKeys = new Set(recentKeys)
  const results: ClothingItem[][] = []
  for (let i = 0; i < count; i++) {
    const combo = buildOutfit(weather, moodId, agenda, excludeKeys, wardrobe)
    if (combo) results.push(combo)
  }
  return results
}

export function outfitKey(pieces: ClothingItem[] | { id: string }[]) {
  return pieces
    .map((p) => p.id)
    .sort()
    .join('|')
}

export function outfitWhy(moodId: MoodId, weather: WeatherSnapshot, agenda: AgendaEvent[]) {
  const impacts = activeImpacts(agenda)
  const formalEvt = impacts.find((e) => e.impact === 'formal')
  const sportEvt = impacts.find((e) => e.impact === 'sport')
  let why = formalEvt
    ? `Adaptée à ton rendez-vous « ${formalEvt.title} » à ${formalEvt.time} — le formel prime sur l'humeur aujourd'hui.`
    : moodOf(moodId).why
  why += ` Adaptée à ${weather.temp}°${weather.rain ? ' · pluie prise en compte' : ''}.`
  if (sportEvt) why += ` 🎒 Pense à ton sac de sport pour « ${sportEvt.title} » à ${sportEvt.time}.`
  return why
}
