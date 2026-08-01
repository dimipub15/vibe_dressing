import type { Config, Context } from '@netlify/functions'

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    outfits: {
      type: 'ARRAY',
      minItems: 1,
      maxItems: 3,
      items: {
        type: 'OBJECT',
        properties: {
          pieceIds: {
            type: 'ARRAY',
            minItems: 2,
            maxItems: 5,
            items: { type: 'STRING' },
          },
          why: { type: 'STRING' },
        },
        required: ['pieceIds', 'why'],
      },
    },
  },
  required: ['outfits'],
}

interface WardrobePiece {
  id: string
  name: string
  category: string
  colorFamily: string
  warmth: string[]
  style: string[]
  vivid: boolean
  rainOk?: boolean
}

interface AgendaImpact {
  title: string
  time: string
  impact: 'formal' | 'sport'
}

interface RequestBody {
  weather: { temp: number; condition: string; rain: boolean }
  mood: { id: string; label: string; description: string }
  agendaImpacts: AgendaImpact[]
  wardrobe: WardrobePiece[]
  excludePieceIdSets: string[][] // combos worn dans les 7 derniers jours, à éviter si possible
  count?: number
}

const RULES = `Règles de cohérence à respecter strictement (ce sont les règles produit de l'app, pas des suggestions) :
1. Chaleur vs météo : si temp < 12°C, n'utiliser que des pièces "chaud" ou "moyen" (superposition avec veste conseillée) ; si 12-20°C, "moyen" ou "leger" ou "chaud" ; si > 20°C, "leger" ou "moyen".
2. Pluie : si rain=true, ne choisir que des chaussures avec rainOk != false.
3. Style vs mood : les pièces doivent correspondre au(x) style(s) associé(s) à l'humeur du jour donnée en contexte. Si un événement de l'agenda a impact="formal", il prime sur le mood : n'utiliser que des pièces style chic ou travail.
4. Composition : soit 1 robe + éventuellement chaussures/veste, soit 1 haut + 1 bas + éventuellement chaussures/veste. Jamais de tenue avec seulement des accessoires.
5. Palette : maximum 3 couleurs (colorFamily) différentes par tenue.
6. Variété : évite si possible les combinaisons d'ids identiques à celles listées dans excludePieceIdSets.
7. N'utilise QUE des id présents dans wardrobe. N'invente jamais un id ou un vêtement qui n'existe pas dans la liste fournie.`

function buildPrompt(body: RequestBody): string {
  const count = body.count ?? 3
  return `Tu proposes ${count} tenues cohérentes pour aujourd'hui, à partir du dressing réel de l'utilisateur.

${RULES}

Contexte météo : ${JSON.stringify(body.weather)}
Humeur du jour : ${JSON.stringify(body.mood)}
Événements d'agenda impactant la tenue : ${JSON.stringify(body.agendaImpacts)}
Dressing disponible (liste exhaustive des pièces utilisables, avec leur id) : ${JSON.stringify(body.wardrobe)}
Combinaisons déjà portées récemment (à éviter si une alternative existe) : ${JSON.stringify(body.excludePieceIdSets)}

Pour chaque tenue, fournis pieceIds (les id exacts des pièces choisies dans wardrobe) et why (une phrase en français, ton chaleureux et direct, qui explique le choix en lien avec la météo et l'humeur — pas de généralités vides).
Réponds uniquement en JSON conforme au schéma fourni.`
}

interface GeminiCandidate {
  content?: { parts?: { text?: string }[] }
}

export default async (req: Request, _context: Context) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 })
  }

  const apiKey = Netlify.env.get('gemini_api_key')
  if (!apiKey) {
    return Response.json({ error: 'gemini_api_key absente côté serveur (Netlify env vars).' }, { status: 500 })
  }

  let body: RequestBody
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Corps de requête JSON invalide.' }, { status: 400 })
  }

  if (!body.wardrobe || body.wardrobe.length === 0) {
    return Response.json({ error: 'Dressing vide — rien à proposer.' }, { status: 400 })
  }

  try {
    const geminiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: buildPrompt(body) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
            temperature: 0.6,
          },
        }),
      },
    )

    if (!geminiRes.ok) {
      const errText = await geminiRes.text()
      return Response.json({ error: `Gemini a renvoyé ${geminiRes.status}: ${errText.slice(0, 300)}` }, { status: 502 })
    }

    const data = (await geminiRes.json()) as { candidates?: GeminiCandidate[] }
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) {
      return Response.json({ error: 'Réponse Gemini vide ou bloquée (safety filters ?).' }, { status: 502 })
    }

    const parsed = JSON.parse(text) as { outfits: { pieceIds: string[]; why: string }[] }

    // Filet de sécurité serveur : on ne fait confiance qu'aux id qui existent réellement dans
    // le dressing envoyé — un modèle génératif peut halluciner un id, jamais aux dépens de la
    // cohérence des données affichées ensuite côté client.
    const validIds = new Set(body.wardrobe.map((p) => p.id))
    const cleaned = parsed.outfits
      .map((o) => ({ ...o, pieceIds: o.pieceIds.filter((id) => validIds.has(id)) }))
      .filter((o) => o.pieceIds.length >= 2)

    return Response.json({ outfits: cleaned }, { status: 200 })
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Erreur inconnue côté function.' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/suggest-outfits',
}
