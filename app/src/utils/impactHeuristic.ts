import type { AgendaImpact } from '../types'

const FORMAL_KEYWORDS = [
  'entretien',
  'réunion',
  'reunion',
  'rdv client',
  'rendez-vous client',
  'présentation',
  'presentation',
  'meeting',
  'conseil',
  'jury',
  'audience',
  'signature',
  'contrat',
  'rdv pro',
  'client',
  'bureau',
  'comité',
  'comite',
]

const SPORT_KEYWORDS = [
  'sport',
  'gym',
  'yoga',
  'course',
  'running',
  'padel',
  'tennis',
  'piscine',
  'natation',
  'fitness',
  'musculation',
  'foot',
  'basket',
  'vélo',
  'velo',
  'randonnée',
  'randonnee',
  'crossfit',
  'escalade',
]

/** Best-effort guess at outfit impact from a calendar event title — refinable later, never blocks the flow. */
export function guessImpact(title: string): AgendaImpact {
  const t = title.toLowerCase()
  if (FORMAL_KEYWORDS.some((k) => t.includes(k))) return 'formal'
  if (SPORT_KEYWORDS.some((k) => t.includes(k))) return 'sport'
  return 'none'
}
