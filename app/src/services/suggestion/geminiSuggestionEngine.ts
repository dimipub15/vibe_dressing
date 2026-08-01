import { moodOf } from '../../constants/catalog'
import type { AgendaEvent, ClothingItem, MoodId, WeatherSnapshot } from '../../types'
import { activeImpacts } from './suggestionEngine'

export interface GeminiOutfit {
  pieces: ClothingItem[]
  why: string
}

/**
 * Demande à Gemini (via la Netlify Function `suggest-outfits`) des tenues cohérentes avec la
 * météo, l'humeur et l'agenda du jour. Ne throw jamais : renvoie null si la requête échoue, si
 * la clé API est absente côté serveur, si le quota gratuit est dépassé, ou si Gemini ne renvoie
 * aucune tenue exploitable — l'appelant (SuggestionScreen) doit alors retomber sur le moteur à
 * règles local (suggestionEngine.ts, generateOutfits), qui ne dépend d'aucun réseau.
 */
export async function suggestOutfitsViaGemini(
  weather: WeatherSnapshot,
  moodId: MoodId,
  agenda: AgendaEvent[],
  wardrobe: ClothingItem[],
  recentKeys: Set<string>,
  count = 3,
): Promise<GeminiOutfit[] | null> {
  if (wardrobe.length === 0) return null
  const mood = moodOf(moodId)

  const payload = {
    weather: { temp: weather.temp, condition: weather.condition, rain: weather.rain },
    mood: { id: mood.id, label: mood.label, description: mood.description },
    agendaImpacts: activeImpacts(agenda).map((e) => ({ title: e.title, time: e.time, impact: e.impact })),
    wardrobe: wardrobe.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      colorFamily: p.colorFamily,
      warmth: p.warmth,
      style: p.style,
      vivid: p.vivid,
      rainOk: p.rainOk,
    })),
    excludePieceIdSets: [...recentKeys].map((k) => k.split('|')),
    count,
  }

  try {
    const res = await fetch('/api/suggest-outfits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return null

    const data = (await res.json()) as { outfits?: { pieceIds: string[]; why: string }[] }
    if (!data.outfits?.length) return null

    const byId = new Map(wardrobe.map((p) => [p.id, p]))
    const resolved = data.outfits
      .map((o) => ({
        // Revérifiée côté client même si la function a déjà filtré côté serveur : on ne
        // fait jamais confiance à une seule couche pour la cohérence des données affichées.
        pieces: o.pieceIds.map((id) => byId.get(id)).filter((p): p is ClothingItem => !!p),
        why: o.why,
      }))
      .filter((o) => o.pieces.length >= 2)

    return resolved.length > 0 ? resolved : null
  } catch {
    return null
  }
}
