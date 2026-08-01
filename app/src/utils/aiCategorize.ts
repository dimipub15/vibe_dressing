import { pipeline } from '@huggingface/transformers'
import { COLOR_FAMILIES } from '../constants/catalog'
import type { Category, ColorFamily } from '../types'

// CLIP zero-shot works far better with short natural-English prompts than with
// the French catalog labels, so we keep a private prompt list and map back to our ids.
const CATEGORY_PROMPTS: { id: Category; prompt: string }[] = [
  { id: 'haut', prompt: 'a top, shirt or blouse' },
  { id: 'bas', prompt: 'pants, trousers or a skirt' },
  { id: 'robe', prompt: 'a dress' },
  { id: 'chaussures', prompt: 'shoes' },
  { id: 'veste', prompt: 'a jacket or coat' },
  { id: 'accessoire', prompt: 'an accessory such as a bag, scarf, belt or hat' },
]

type ZeroShotResult = { label: string; score: number }
type ZeroShotClassifier = (image: string, labels: string[]) => Promise<ZeroShotResult[]>

let classifierPromise: Promise<ZeroShotClassifier> | null = null
function getClassifier(): Promise<ZeroShotClassifier> {
  if (!classifierPromise) {
    classifierPromise = pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
      dtype: 'q8',
    }) as unknown as Promise<ZeroShotClassifier>
  }
  return classifierPromise
}

/** Runs fully client-side (WASM). Never throws: callers should treat a null result as "no suggestion". */
export async function suggestCategory(imageDataUrl: string): Promise<Category | null> {
  try {
    const classify = await getClassifier()
    const result = await classify(
      imageDataUrl,
      CATEGORY_PROMPTS.map((c) => c.prompt),
    )
    const topPrompt = result[0]?.label
    return CATEGORY_PROMPTS.find((c) => c.prompt === topPrompt)?.id ?? null
  } catch {
    return null
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)]
}

/**
 * Samples the average pixel color of the garment (ignoring transparent/near-transparent
 * pixels from the background-removal mask) and matches it to the closest catalog swatch.
 * Must run on an image that still has its alpha channel — i.e. the raw cutout, before it
 * gets flattened onto the opaque backdrop for display.
 */
export function suggestColorFamily(img: HTMLImageElement): ColorFamily | null {
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 200 / Math.max(img.width, img.height))
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)

    let r = 0
    let g = 0
    let b = 0
    let n = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue // skip transparent/removed-background pixels
      r += data[i]
      g += data[i + 1]
      b += data[i + 2]
      n++
    }
    if (n === 0) return null
    r /= n
    g /= n
    b /= n

    let closest: ColorFamily | null = null
    let bestDist = Infinity
    for (const fam of COLOR_FAMILIES) {
      const [fr, fg, fb] = hexToRgb(fam.swatch)
      const dist = (r - fr) ** 2 + (g - fg) ** 2 + (b - fb) ** 2
      if (dist < bestDist) {
        bestDist = dist
        closest = fam.id
      }
    }
    return closest
  } catch {
    return null
  }
}
