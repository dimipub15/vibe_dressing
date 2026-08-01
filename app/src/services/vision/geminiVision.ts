import type { Category, ColorFamily, Style, Warmth } from '../../types'

export interface VisionAnalysis {
  category: Category
  colorFamily: ColorFamily
  warmth: Warmth[]
  style: Style[]
}

/**
 * Analyse une photo de vêtement via la Netlify Function `analyze-item` (Gemini, clé serveur
 * uniquement). Ne throw jamais : un échec réseau/quota/parsing renvoie null et l'appelant doit
 * retomber sur la suggestion locale (CLIP, aiCategorize.ts) ou la saisie manuelle.
 */
export async function analyzeItemPhoto(imageDataUrl: string): Promise<VisionAnalysis | null> {
  try {
    const res = await fetch('/api/analyze-item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as Partial<VisionAnalysis>
    if (!data.category || !data.colorFamily || !data.warmth?.length || !data.style?.length) return null
    return {
      category: data.category,
      colorFamily: data.colorFamily,
      warmth: data.warmth,
      style: data.style,
    }
  } catch {
    return null
  }
}
