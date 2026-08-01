import type { Config, Context } from '@netlify/functions'

// Garde ces listes synchronisées à la main avec src/constants/catalog.ts — les functions
// Netlify tournent hors du bundle Vite et ne peuvent pas importer le code client directement.
const CATEGORY_IDS = ['haut', 'bas', 'robe', 'chaussures', 'veste', 'accessoire']
const WARMTH_IDS = ['leger', 'moyen', 'chaud']
const STYLE_IDS = ['decontracte', 'chic', 'sport', 'travail', 'smart']
const COLOR_IDS = ['neutre', 'bleu', 'camel', 'vert', 'rose', 'jaune', 'rouge', 'noir', 'blanc']

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    category: { type: 'STRING', enum: CATEGORY_IDS },
    colorFamily: { type: 'STRING', enum: COLOR_IDS },
    warmth: { type: 'ARRAY', items: { type: 'STRING', enum: WARMTH_IDS }, minItems: 1 },
    style: { type: 'ARRAY', items: { type: 'STRING', enum: STYLE_IDS }, minItems: 1 },
  },
  required: ['category', 'colorFamily', 'warmth', 'style'],
}

const PROMPT = `Tu catalogues un vêtement pour une app de dressing personnel. La photo montre le vêtement seul, détouré sur fond neutre.
Réponds STRICTEMENT selon ce schéma, sans texte hors JSON :
- category : une seule valeur parmi haut, bas, robe, chaussures, veste, accessoire.
- colorFamily : la couleur DOMINANTE du vêtement (pas du fond), une seule valeur parmi neutre, bleu, camel, vert, rose, jaune, rouge, noir, blanc.
- warmth : à quelle(s) météo ce vêtement convient — une ou plusieurs valeurs parmi leger (été/chaud dehors), moyen (mi-saison), chaud (hiver/superposition).
- style : une ou plusieurs valeurs parmi decontracte, chic, sport, travail, smart (= business casual).
Si tu hésites entre deux valeurs proches, choisis la plus probable plutôt que d'inventer une valeur hors de ces listes.`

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

  let body: { imageDataUrl?: string }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Corps de requête JSON invalide.' }, { status: 400 })
  }

  const imageDataUrl = body.imageDataUrl
  const match = imageDataUrl?.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) {
    return Response.json({ error: 'imageDataUrl manquant ou mal formé (attendu: data URL base64).' }, { status: 400 })
  }
  const [, mimeType, base64Data] = match

  try {
    const geminiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ inline_data: { mime_type: mimeType, data: base64Data } }, { text: PROMPT }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
            temperature: 0.2,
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

    const parsed = JSON.parse(text)
    return Response.json(parsed, { status: 200 })
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Erreur inconnue côté function.' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/analyze-item',
}
