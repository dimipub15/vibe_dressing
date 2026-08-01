import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getCalendarAgendaForToday } from '../services/calendar/todayAgenda'
import { dataService } from '../services/data'
import { suggestOutfitsViaGemini } from '../services/suggestion/geminiSuggestionEngine'
import { buildOutfit, outfitKey, outfitWhy } from '../services/suggestion/suggestionEngine'
import { weatherService } from '../services/weather'
import type { AgendaEvent, ClothingItem, MoodId, WeatherSnapshot } from '../types'
import { todayKey } from '../utils/date'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export default function SuggestionScreen() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const agendaFromNav = (location.state as { agenda?: AgendaEvent[] } | null)?.agenda

  const [loading, setLoading] = useState(true)
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null)
  const [mood, setMood] = useState<MoodId | null>(null)
  const [agenda, setAgenda] = useState<AgendaEvent[]>([])
  const [wardrobe, setWardrobe] = useState<ClothingItem[]>([])
  const [combos, setCombos] = useState<ClothingItem[][]>([])
  const [whys, setWhys] = useState<string[]>([])
  const [wornIdx, setWornIdx] = useState<Set<number>>(new Set())

  async function loadAndGenerate() {
    if (!user) return
    setLoading(true)
    const dateKey = todayKey()
    const [w, m, ag, items, outfits] = await Promise.all([
      weatherService.getToday(),
      dataService.getTodayMood(user.id, dateKey),
      agendaFromNav
        ? Promise.resolve(agendaFromNav)
        : Promise.all([dataService.listAgenda(user.id, dateKey), getCalendarAgendaForToday(user.id)]).then(([manual, cal]) => [
            ...cal,
            ...manual,
          ]),
      dataService.listClothes(user.id),
      dataService.listOutfits(user.id),
    ])
    setWeather(w)
    setMood(m)
    setAgenda(ag)
    setWardrobe(items)

    if (!m) {
      setLoading(false)
      return
    }

    const recentKeys = new Set(
      outfits
        .filter((o) => o.worn && Date.now() - new Date(o.createdAt).getTime() < SEVEN_DAYS_MS)
        .map((o) => outfitKey(o.pieces)),
    )

    // Gemini d'abord (raisonnement plus fin sur météo + humeur + agenda), repli automatique
    // sur le moteur à règles local si indisponible (hors-ligne, quota gratuit dépassé, clé
    // absente en dev) — jamais d'écran bloqué faute de réseau.
    const geminiResult = await suggestOutfitsViaGemini(w, m, ag, items, recentKeys, 3)
    if (geminiResult) {
      setCombos(geminiResult.map((o) => o.pieces))
      setWhys(geminiResult.map((o) => o.why))
      setWornIdx(new Set())
      setLoading(false)
      return
    }

    const excludeKeys = new Set(recentKeys)
    const generated: ClothingItem[][] = []
    for (let i = 0; i < 3; i++) {
      const combo = buildOutfit(w, m, ag, excludeKeys, items)
      if (combo) generated.push(combo)
    }
    setCombos(generated)
    setWhys(generated.map(() => outfitWhy(m, w, ag)))
    setWornIdx(new Set())
    setLoading(false)
  }

  useEffect(() => {
    loadAndGenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  function handleAnother(idx: number) {
    if (!weather || !mood) return
    // Régénération locale (règles), pas d'appel Gemini ici : le free tier a un quota
    // quotidien serré, on le réserve à la génération initiale de la page.
    const excludeKeys = new Set(combos.map((c) => outfitKey(c)))
    const combo = buildOutfit(weather, mood, agenda, excludeKeys, wardrobe)
    if (!combo) {
      toast("Plus d'autres combinaisons avec ces filtres !")
      return
    }
    setCombos((prev) => prev.map((c, i) => (i === idx ? combo : c)))
    setWhys((prev) => prev.map((w, i) => (i === idx ? outfitWhy(mood, weather, agenda) : w)))
  }

  function handleLove() {
    toast("Noté ! L'app retiendra ce style. ❤️")
  }

  async function handleWear(idx: number) {
    if (!user || !weather || !mood) return
    const combo = combos[idx]
    await dataService.createOutfit(user.id, {
      pieceIds: combo.map((p) => p.id),
      pieces: combo.map((p) => ({ id: p.id, name: p.name, photo: p.photo, swatch: p.swatch })),
      mood,
      weather: weather.id,
      temp: weather.temp,
      feedback: null,
      worn: true,
    })
    setWornIdx((prev) => new Set(prev).add(idx))
    toast('Belle journée ! Tenue enregistrée dans ton historique. ✨')
  }

  if (loading) {
    return (
      <AppShell showNav={false}>
        <div className="flex min-h-screen items-center justify-center text-sm text-muted">Génération de tes tenues…</div>
      </AppShell>
    )
  }

  if (!mood) {
    return (
      <AppShell showNav={false}>
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm text-muted">Choisis d'abord ton humeur du jour sur l'écran « Ma journée ».</p>
          <button onClick={() => navigate('/journee')} className="rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white">
            Retour à ma journée
          </button>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell showNav={false}>
      <div className="flex items-center gap-3 border-b border-line px-4 py-4">
        <button onClick={() => navigate('/journee')} className="text-xl text-muted" aria-label="Retour">
          ←
        </button>
        <div>
          <h1 className="font-display text-lg font-bold">Tes suggestions</h1>
          <p className="text-[11px] text-muted">{weather ? `${weather.temp}° · ${weather.condition}` : ''}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3.5 p-4">
        {combos.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-card p-5 text-center text-[13.5px] leading-relaxed text-muted">
            Aucune combinaison possible avec ces filtres — ajoute quelques pièces à ton dressing (il manque peut-être un haut, un bas ou des chaussures adaptés à cette météo).
            <div className="mt-3">
              <button onClick={() => navigate('/dressing')} className="rounded-xl bg-accent px-4 py-2.5 text-[12.5px] font-bold text-white">
                Aller à mon dressing
              </button>
            </div>
          </div>
        )}

        {combos.map((combo, idx) => (
          <div key={idx} className="animate-pop rounded-[18px] border border-line bg-card p-4" style={{ animationDelay: `${idx * 0.08}s` }}>
            <div className="font-display text-base font-bold">Tenue {idx + 1}</div>
            <div className="mb-3 mt-0.5 text-[12px] text-muted">{whys[idx]}</div>
            <div className="flex flex-wrap gap-2.5">
              {combo.map((piece) => (
                <div key={piece.id} className="flex w-[82px] flex-col items-center gap-1.5 rounded-[13px] border border-line bg-paper p-2">
                  <div className="flex h-[62px] w-[62px] items-center justify-center overflow-hidden rounded-[11px] border border-black/5">
                    {piece.photo ? (
                      <img src={piece.photo} alt={piece.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full" style={{ background: piece.swatch }} />
                    )}
                  </div>
                  <div className="text-center text-[10px] font-semibold leading-tight">{piece.name}</div>
                </div>
              ))}
            </div>
            <div className="mt-3.5 flex gap-2">
              <button onClick={handleLove} className="flex-1 rounded-xl border-[1.5px] border-line bg-card py-2.5 text-[12px] font-bold">
                ❤️ J'adore
              </button>
              <button onClick={() => handleAnother(idx)} className="flex-1 rounded-xl border-[1.5px] border-line bg-card py-2.5 text-[12px] font-bold">
                🔄 Une autre
              </button>
              <button
                onClick={() => handleWear(idx)}
                disabled={wornIdx.has(idx)}
                className="flex-1 rounded-xl border-[1.5px] border-accent bg-accent py-2.5 text-[12px] font-bold text-white disabled:bg-line disabled:border-line disabled:text-muted"
              >
                {wornIdx.has(idx) ? '✓ Portée' : '✓ Je porte celle-ci'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  )
}
