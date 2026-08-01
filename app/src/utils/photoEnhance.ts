import { removeBackground } from '@imgly/background-removal'
import { suggestColorFamily } from './aiCategorize'
import type { ColorFamily } from '../types'

// fp16 model: noticeably better edge/mask quality than the int8-quantized tier on low-contrast
// photos (e.g. a light garment on a light background), at a still-reasonable download/inference cost.
const BG_REMOVAL_CONFIG = { model: 'isnet_fp16' as const }
const BACKDROP_COLOR = '#f6f4f0' // --color-paper, matches the app's card backdrop
const ENHANCE_FILTER = 'contrast(1.06) saturate(1.08) brightness(1.02)'

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image invalide.'))
    img.src = URL.createObjectURL(blob)
  })
}

/**
 * Cuts the item out from its background (runs fully client-side, no server, no API key)
 * and re-composites it on a clean neutral backdrop with a light auto-enhance — the
 * "catalog photo" look. Never throws by design at the call site: callers should catch
 * and fall back to `compressPhoto` if the model fails to load or the browser lacks WASM.
 */
export async function cutoutAndEnhance(
  file: File,
  maxSize = 500,
  quality = 0.85,
): Promise<{ photo: string; colorGuess: ColorFamily | null }> {
  const cutoutBlob = await removeBackground(file, BG_REMOVAL_CONFIG)
  const img = await loadImage(cutoutBlob)
  try {
    // Sample color while the alpha channel (background-removal mask) is still intact.
    const colorGuess = suggestColorFamily(img)
    const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * ratio)
    canvas.height = Math.round(img.height * ratio)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponible.')
    ctx.fillStyle = BACKDROP_COLOR
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.filter = ENHANCE_FILTER
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return { photo: canvas.toDataURL('image/jpeg', quality), colorGuess }
  } finally {
    URL.revokeObjectURL(img.src)
  }
}
