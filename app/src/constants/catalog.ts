import type { Category, ColorFamily, MoodId, Style, Warmth, WeatherId } from '../types'

// Labels benchmarked against Zalando / Vinted / La Redoute's own category naming.
export const CATEGORIES: { id: Category; label: string; emoji: string }[] = [
  { id: 'haut', label: 'Hauts', emoji: '👕' },
  { id: 'bas', label: 'Bas', emoji: '👖' },
  { id: 'robe', label: 'Robes', emoji: '👗' },
  { id: 'chaussures', label: 'Chaussures', emoji: '👟' },
  { id: 'veste', label: 'Vestes & Manteaux', emoji: '🧥' },
  { id: 'accessoire', label: 'Accessoires', emoji: '🧣' },
]

export const WARMTHS: { id: Warmth; label: string }[] = [
  { id: 'leger', label: 'Léger' },
  { id: 'moyen', label: 'Moyen' },
  { id: 'chaud', label: 'Chaud' },
]

export const STYLES: { id: Style; label: string }[] = [
  { id: 'decontracte', label: 'Décontracté' },
  { id: 'smart', label: 'Business Casual' },
  { id: 'chic', label: 'Chic' },
  { id: 'sport', label: 'Sport' },
  { id: 'travail', label: 'Travail' },
]

export const COLOR_FAMILIES: { id: ColorFamily; label: string; vivid: boolean; swatch: string }[] = [
  { id: 'blanc', label: 'Blanc / Clair', vivid: false, swatch: '#faf9f6' },
  { id: 'neutre', label: 'Neutre', vivid: false, swatch: '#e8e5df' },
  { id: 'bleu', label: 'Bleu', vivid: false, swatch: '#a9c8e8' },
  { id: 'camel', label: 'Camel / marron', vivid: false, swatch: '#c49a6c' },
  { id: 'vert', label: 'Vert', vivid: false, swatch: '#8fae8b' },
  { id: 'rose', label: 'Rose', vivid: true, swatch: '#e8a9c0' },
  { id: 'jaune', label: 'Jaune / orange', vivid: true, swatch: '#d9a441' },
  { id: 'rouge', label: 'Rouge / corail', vivid: true, swatch: '#e8846b' },
  { id: 'noir', label: 'Noir / Foncé', vivid: false, swatch: '#232220' },
]

export const MOODS: {
  id: MoodId
  emoji: string
  label: string
  description: string
  styles: Style[]
  vivid?: boolean
  neutral?: boolean
  why: string
}[] = [
  {
    id: 'sport',
    emoji: '🏃',
    label: 'Sportif',
    description: 'Pour bouger librement — sport, balade active, journée physique.',
    styles: ['sport', 'decontracte'],
    why: 'Facile à vivre, tu peux bouger toute la journée.',
  },
  {
    id: 'decontracte',
    emoji: '😌',
    label: 'Décontracté',
    description: 'Pour une journée tranquille, confortable, sans prise de tête.',
    styles: ['decontracte'],
    why: 'Zéro contrainte, confort avant tout — toutes les couleurs sont permises.',
  },
  {
    id: 'smart',
    emoji: '💻',
    label: 'Bureau',
    description: 'Ta journée de travail classique — confortable mais soigné, pour un bureau pas trop formel.',
    styles: ['smart'],
    why: 'Confortable et soigné, parfait pour une journée de bureau normale.',
  },
  {
    id: 'chic',
    emoji: '🥂',
    label: 'Festif',
    description: 'Anniversaire, mariage, fête — une allure qui sort de l\'ordinaire pour un jour spécial.',
    styles: ['chic'],
    why: 'Une allure qui sort de l\'ordinaire, parfaite pour un jour spécial.',
  },
  {
    id: 'travail',
    emoji: '👔',
    label: 'Rendez-vous important',
    description: 'Entretien, présentation, client à impressionner — la tenue qui inspire confiance.',
    styles: ['travail'],
    neutral: true,
    why: 'Silhouette nette et sobre — tu entres dans la pièce, on te remarque.',
  },
]

export const WEATHERS: { id: WeatherId; emoji: string; label: string; temp: number; condition: string; rain: boolean }[] = [
  { id: 'sun', emoji: '☀️', label: 'Soleil', temp: 24, condition: 'Ensoleillé', rain: false },
  { id: 'cloud', emoji: '⛅', label: 'Nuages', temp: 15, condition: 'Nuageux', rain: false },
  { id: 'rain', emoji: '🌧️', label: 'Pluie', temp: 11, condition: 'Pluvieux', rain: true },
  { id: 'cold', emoji: '❄️', label: 'Froid', temp: 5, condition: 'Froid sec', rain: false },
]

export const SKY_GRADIENTS: Record<WeatherId, string> = {
  sun: 'linear-gradient(160deg, #f4a259 0%, #f7c873 55%, #fbe3b2 100%)',
  cloud: 'linear-gradient(160deg, #7d8ba1 0%, #a9b4c4 55%, #d5dbe3 100%)',
  rain: 'linear-gradient(160deg, #3f4d63 0%, #5d7089 55%, #8b9bb0 100%)',
  cold: 'linear-gradient(160deg, #5a7d9a 0%, #8fb3cf 55%, #d6e8f2 100%)',
}

export const GREETING_EMOJI: Record<WeatherId, string> = {
  sun: '☀️',
  cloud: '👋',
  rain: '☔',
  cold: '🧣',
}

export function colorFamilyOf(id: ColorFamily) {
  return COLOR_FAMILIES.find((c) => c.id === id)!
}

export function moodOf(id: MoodId) {
  return MOODS.find((m) => m.id === id)!
}

export function weatherOf(id: WeatherId) {
  return WEATHERS.find((w) => w.id === id)!
}
