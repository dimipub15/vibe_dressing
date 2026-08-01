import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import SectionLabel from '../components/SectionLabel'
import { GREETING_EMOJI, MOODS, moodOf, SKY_GRADIENTS, WEATHERS } from '../constants/catalog'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { calendarProviders } from '../services/calendar'
import { getCalendarAgendaForToday, isCalendarSourced } from '../services/calendar/todayAgenda'
import { dataService } from '../services/data'
import { getCityPhotos } from '../services/photo/cityPhotoService'
import { weatherService } from '../services/weather'
import type { AgendaEvent, AgendaImpact, MoodId, WeatherId, WeatherSnapshot } from '../types'
import { todayKey, todayLong } from '../utils/date'

const IMPACT_LABEL: Record<AgendaImpact, string> = {
  none: 'Sans impact tenue',
  formal: 'Tenue formelle requise',
  sport: 'Prévoir affaires de sport',
}
const IMPACT_STYLE: Record<AgendaImpact, string> = {
  none: 'bg-paper text-muted',
  formal: 'bg-[#f6e8e0] text-[#a05a2c]',
  sport: 'bg-[#e3eef8] text-[#33648f]',
}

export default function TodayScreen() {
  const { user, signOutUser } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const dateKey = todayKey()

  const [weather, setWeather] = useState<WeatherSnapshot | null>(null)
  const [weatherLoading, setWeatherLoading] = useState(true)
  const [weatherError, setWeatherError] = useState<string | null>(null)
  const [cityPhotos, setCityPhotos] = useState<string[]>([])
  const [photoIndex, setPhotoIndex] = useState(0)
  const [showManualWeather, setShowManualWeather] = useState(false)
  const [agenda, setAgenda] = useState<AgendaEvent[]>([])
  const [mood, setMood] = useState<MoodId | null>(null)
  const [showAgendaForm, setShowAgendaForm] = useState(false)
  const [evtTime, setEvtTime] = useState('09:00')
  const [evtTitle, setEvtTitle] = useState('')
  const [evtImpact, setEvtImpact] = useState<AgendaImpact>('none')
  const [evtSyncToCalendar, setEvtSyncToCalendar] = useState(true)
  const [editingEvent, setEditingEvent] = useState<AgendaEvent | null>(null)

  const writableProvider = calendarProviders.find((p) => p.isConnected() && p.createEvent)

  async function loadWeather() {
    setWeatherLoading(true)
    setWeatherError(null)
    try {
      const w = await weatherService.getToday(user?.city)
      setWeather(w)
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Météo indisponible pour le moment.')
      setShowManualWeather(true)
    } finally {
      setWeatherLoading(false)
    }
  }

  async function loadAgenda() {
    if (!user) return
    const [manual, fromCalendars] = await Promise.all([
      dataService.listAgenda(user.id, dateKey),
      getCalendarAgendaForToday(user.id),
    ])
    setAgenda([...fromCalendars, ...manual].sort((a, b) => a.time.localeCompare(b.time)))
  }

  useEffect(() => {
    loadWeather()
    if (!user) return
    loadAgenda()
    dataService.getTodayMood(user.id, dateKey).then(setMood)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, dateKey])

  useEffect(() => {
    const place = weather?.place
    if (!place || place === 'Choisi manuellement') {
      setCityPhotos([])
      setPhotoIndex(0)
      return
    }
    let cancelled = false
    getCityPhotos(place, weather.isDay).then((photos) => {
      if (cancelled) return
      setCityPhotos(photos)
      setPhotoIndex(0)
    })
    return () => {
      cancelled = true
    }
  }, [weather?.place, weather?.isDay])

  useEffect(() => {
    if (cityPhotos.length < 2) return
    const interval = setInterval(() => {
      setPhotoIndex((i) => (i + 1) % cityPhotos.length)
    }, 60_000)
    return () => clearInterval(interval)
  }, [cityPhotos])

  function pickManualWeather(id: WeatherId) {
    const w = WEATHERS.find((x) => x.id === id)!
    const hour = new Date().getHours()
    setWeather({ id: w.id, temp: w.temp, condition: w.condition, rain: w.rain, place: 'Choisi manuellement', isDay: hour >= 7 && hour < 20 })
    setShowManualWeather(false)
  }

  async function handleSelectMood(id: MoodId) {
    if (!user) return
    setMood(id)
    await dataService.setTodayMood(user.id, dateKey, id)
  }

  async function handleToggleAgenda(event: AgendaEvent) {
    if (!user) return
    if (isCalendarSourced(event)) {
      setAgenda((prev) => prev.map((e) => (e.id === event.id ? { ...e, included: !e.included } : e)))
      return
    }
    await dataService.toggleAgendaEvent(user.id, dateKey, event.id)
    await loadAgenda()
  }

  async function handleRemoveAgenda(id: string) {
    if (!user) return
    await dataService.removeAgendaEvent(user.id, dateKey, id)
    await loadAgenda()
  }

  function openEditForm(event: AgendaEvent) {
    setEditingEvent(event)
    setEvtTime(event.time)
    setEvtTitle(event.title)
    setEvtImpact(event.impact)
    setShowAgendaForm(true)
  }

  function closeAgendaForm() {
    setEditingEvent(null)
    setEvtTitle('')
    setEvtImpact('none')
    setEvtTime('09:00')
    setShowAgendaForm(false)
  }

  function timeToday(time: string) {
    const [hours, minutes] = time.split(':').map(Number)
    const d = new Date()
    d.setHours(hours, minutes, 0, 0)
    return d
  }

  async function handleSaveAgenda() {
    if (!user || !evtTitle.trim()) return

    if (editingEvent) {
      await dataService.updateAgendaEvent(user.id, dateKey, editingEvent.id, {
        time: evtTime,
        title: evtTitle.trim(),
        impact: evtImpact,
      })
      if (editingEvent.externalEventId && editingEvent.externalProvider) {
        const provider = calendarProviders.find((p) => p.id === editingEvent.externalProvider)
        if (provider?.updateEvent) {
          try {
            const start = timeToday(evtTime)
            const end = new Date(start.getTime() + 60 * 60 * 1000)
            await provider.updateEvent(editingEvent.externalEventId, { title: evtTitle.trim(), start, end })
            toast(`Rendez-vous mis à jour dans Vibe et ${provider.label} ! ✨`)
          } catch (err) {
            toast(err instanceof Error ? err.message : `Mis à jour dans Vibe, mais pas dans ${provider.label}.`)
          }
        }
      } else {
        toast('Rendez-vous mis à jour.')
      }
    } else {
      let externalEventId: string | undefined
      let externalProvider = undefined as AgendaEvent['externalProvider']
      if (evtSyncToCalendar && writableProvider?.createEvent) {
        const start = timeToday(evtTime)
        const end = new Date(start.getTime() + 60 * 60 * 1000)
        try {
          externalEventId = await writableProvider.createEvent({ title: evtTitle.trim(), start, end })
          externalProvider = writableProvider.id
        } catch (err) {
          toast(err instanceof Error ? err.message : `Ajouté dans Vibe, mais pas dans ${writableProvider.label}.`)
        }
      }
      await dataService.addAgendaEvent(user.id, dateKey, {
        time: evtTime,
        title: evtTitle.trim(),
        impact: evtImpact,
        included: true,
        externalEventId,
        externalProvider,
      })
      toast(
        externalEventId && writableProvider
          ? `Rendez-vous ajouté à ta journée et à ${writableProvider.label} ! ✨`
          : 'Rendez-vous ajouté à ta journée.',
      )
    }

    await loadAgenda()
    closeAgendaForm()
  }

  function handleGenerate() {
    if (!mood) return
    navigate('/suggestion', { state: { agenda } })
  }

  async function handleSignOut() {
    await signOutUser()
    navigate('/login')
  }

  return (
    <AppShell>
      <div className="relative overflow-hidden px-5 pb-7 pt-7 text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.25)]">
        {cityPhotos[photoIndex] && (
          <div
            key={cityPhotos[photoIndex]}
            className="animate-photo-fade absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${cityPhotos[photoIndex]})` }}
            aria-hidden="true"
          />
        )}
        {/* Faint neutral scrim, always present when there's a photo, so white text stays legible regardless of the photo's own brightness. */}
        {cityPhotos[photoIndex] && <div className="absolute inset-0 bg-black/20" aria-hidden="true" />}
        <div
          className="absolute inset-0 transition-[background,opacity] duration-700"
          style={{
            background: weather ? SKY_GRADIENTS[weather.id] : SKY_GRADIENTS.sun,
            opacity: cityPhotos[photoIndex] ? 0.28 : 1,
          }}
          aria-hidden="true"
        />
        <div className="relative">
          <div className="flex items-center justify-between">
            <div className="font-display text-[13px] uppercase tracking-[0.14em] opacity-90">Vibe</div>
            <button onClick={handleSignOut} className="text-[11px] font-semibold opacity-80 underline-offset-2 hover:underline">
              {user?.firstName} · Déconnexion
            </button>
          </div>
          <div className="mt-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] opacity-75">{todayLong()}</p>
              <h1 className="mt-0.5 font-display text-[32px] font-bold leading-tight drop-shadow-sm">
                Bonjour{user?.firstName ? ` ${user.firstName}` : ''}
                {weather ? ` ${GREETING_EMOJI[weather.id]}` : ' 👋'}
              </h1>
            </div>
            <button
              onClick={loadWeather}
              disabled={weatherLoading}
              aria-label="Actualiser la météo"
              className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-base opacity-90 backdrop-blur-sm transition hover:bg-white/25 hover:opacity-100 disabled:opacity-40"
            >
              {weatherLoading ? '…' : '🔄'}
            </button>
          </div>
          <div className="mt-4 flex items-baseline gap-2.5">
            <span className="font-display text-[42px] font-medium drop-shadow-sm">{weather ? `${weather.temp}°` : '—'}</span>
            <span className="text-[15px] font-medium opacity-95">{weather?.condition}</span>
          </div>
          <div className="mt-1 text-[12px] opacity-80">
            {weather?.place ? `📍 ${weather.place}` : weatherLoading ? 'Localisation en cours…' : ''}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-4">
        {weatherError && (
          <div className="rounded-[14px] border-[1.5px] border-line bg-card p-3 text-[12px] text-muted">
            <p>⚠️ {weatherError}</p>
            {!showManualWeather && (
              <button onClick={() => setShowManualWeather(true)} className="mt-1 font-semibold text-accent underline-offset-2 hover:underline">
                Choisir la météo manuellement
              </button>
            )}
          </div>
        )}

        {showManualWeather && (
          <div>
            <SectionLabel right={<button onClick={() => setShowManualWeather(false)} className="text-muted">Masquer</button>}>
              Choisir la météo manuellement
            </SectionLabel>
            <div className="grid grid-cols-4 gap-2">
              {WEATHERS.map((w) => (
                <button
                  key={w.id}
                  onClick={() => pickManualWeather(w.id)}
                  className={`rounded-[14px] border-[1.5px] px-1 py-2.5 text-center transition ${
                    weather?.id === w.id ? 'border-accent bg-accent-soft' : 'border-line bg-card'
                  }`}
                >
                  <span className="block text-[21px]">{w.emoji}</span>
                  <span className="mt-1 block text-[11px] font-semibold">{w.label}</span>
                  <span className="block text-[10.5px] text-muted">{w.temp}°</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <SectionLabel right="📅">Mes rendez-vous aujourd'hui</SectionLabel>
          <div className="flex flex-col gap-2">
            {agenda.map((e) => {
              const fromCalendar = isCalendarSourced(e)
              return (
                <div
                  key={e.id}
                  className={`flex items-center gap-2.5 rounded-[14px] border-[1.5px] px-3.5 py-2.5 transition ${
                    e.included ? 'border-accent bg-accent-soft shadow-[0_2px_10px_-4px_rgba(47,93,80,0.35)]' : 'border-line bg-card opacity-60'
                  }`}
                >
                  <button onClick={() => handleToggleAgenda(e)} className="flex flex-1 items-center gap-2.5 text-left">
                    <span className="font-display min-w-[46px] text-sm font-bold">{e.time}</span>
                    <span className="flex-1">
                      <span className="block text-[13px] font-semibold text-ink">
                        {fromCalendar && <span className="mr-1">📅</span>}
                        {e.title}
                      </span>
                      <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.06em] ${IMPACT_STYLE[e.impact]}`}>
                        {IMPACT_LABEL[e.impact]}
                      </span>
                    </span>
                    <span
                      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border-[1.5px] text-[13px] text-white ${
                        e.included ? 'border-accent bg-accent' : 'border-line'
                      }`}
                    >
                      {e.included ? '✓' : ''}
                    </span>
                  </button>
                  {!fromCalendar && (
                    <>
                      <button onClick={() => openEditForm(e)} className="text-muted" aria-label="Modifier">
                        ✎
                      </button>
                      <button onClick={() => handleRemoveAgenda(e.id)} className="text-muted" aria-label="Supprimer">
                        ×
                      </button>
                    </>
                  )}
                </div>
              )
            })}

            {!showAgendaForm ? (
              <button
                onClick={() => setShowAgendaForm(true)}
                className="rounded-[14px] border-[1.5px] border-dashed border-line bg-card py-2.5 text-[12.5px] font-semibold text-muted"
              >
                + Ajouter un rendez-vous
              </button>
            ) : (
              <div className="flex flex-col gap-2 rounded-[14px] border-[1.5px] border-line bg-card p-3">
                <div className="flex gap-2">
                  <input
                    type="time"
                    value={evtTime}
                    onChange={(e) => setEvtTime(e.target.value)}
                    className="w-24 rounded-lg border border-line bg-paper px-2 py-1.5 text-[12.5px]"
                  />
                  <input
                    value={evtTitle}
                    onChange={(e) => setEvtTitle(e.target.value)}
                    placeholder="Titre (ex. Entretien client)"
                    className="flex-1 rounded-lg border border-line bg-paper px-2 py-1.5 text-[12.5px]"
                  />
                </div>
                <div className="flex gap-1.5">
                  {(['none', 'formal', 'sport'] as AgendaImpact[]).map((impact) => (
                    <button
                      key={impact}
                      onClick={() => setEvtImpact(impact)}
                      className={`flex-1 rounded-lg border-[1.5px] px-2 py-1.5 text-[11px] font-semibold ${
                        evtImpact === impact ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink'
                      }`}
                    >
                      {IMPACT_LABEL[impact]}
                    </button>
                  ))}
                </div>
                {!editingEvent && writableProvider && (
                  <label className="flex items-center gap-2 text-[11.5px] font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={evtSyncToCalendar}
                      onChange={(e) => setEvtSyncToCalendar(e.target.checked)}
                      className="h-4 w-4 accent-accent"
                    />
                    Aussi l'ajouter à {writableProvider.label}
                  </label>
                )}
                {editingEvent?.externalEventId && (
                  <p className="text-[11px] text-muted">📅 Cette modification sera aussi répercutée sur ton agenda connecté.</p>
                )}
                <div className="flex gap-2">
                  <button onClick={closeAgendaForm} className="flex-1 rounded-lg border-[1.5px] border-line bg-card py-2 text-[12px] font-bold">
                    Annuler
                  </button>
                  <button
                    onClick={handleSaveAgenda}
                    disabled={!evtTitle.trim()}
                    className="flex-[2] rounded-lg bg-accent py-2 text-[12px] font-bold text-white disabled:bg-line disabled:text-muted"
                  >
                    {editingEvent ? 'Enregistrer' : 'Ajouter'}
                  </button>
                </div>
              </div>
            )}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            Touche un rendez-vous pour l'inclure ou non dans la suggestion. 📅 = importé automatiquement de ton agenda connecté (onglet Agenda).
          </p>
        </div>

        <div>
          <SectionLabel>Humeur du jour</SectionLabel>
          <div className="grid grid-cols-5 gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.id}
                onClick={() => handleSelectMood(m.id)}
                className={`rounded-[14px] border-[1.5px] px-0.5 py-3 text-center transition-all ${
                  mood === m.id
                    ? 'border-accent bg-accent text-white shadow-[0_6px_16px_-4px_rgba(47,93,80,0.45)]'
                    : 'border-line bg-card hover:border-accent/40'
                }`}
              >
                <span className="block text-[22px]">{m.emoji}</span>
                <span className="mt-1 block text-[10px] font-semibold">{m.label}</span>
              </button>
            ))}
          </div>
          {mood && (
            <p className="mt-2.5 rounded-[10px] bg-accent-soft px-3 py-2 text-[11.5px] leading-relaxed text-accent">
              {moodOf(mood).description}
            </p>
          )}
        </div>

        <button
          onClick={handleGenerate}
          disabled={!mood}
          className="rounded-2xl bg-accent py-4 font-display text-lg font-bold tracking-[0.01em] text-white shadow-[0_10px_24px_-8px_rgba(47,93,80,0.55)] transition hover:brightness-110 disabled:bg-line disabled:text-muted disabled:shadow-none"
        >
          Propose-moi une tenue
        </button>
      </div>
    </AppShell>
  )
}
