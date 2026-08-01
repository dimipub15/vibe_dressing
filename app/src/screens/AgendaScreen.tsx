import { useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import SectionLabel from '../components/SectionLabel'
import { calendarProviders } from '../services/calendar'
import type { CalendarEvent } from '../types'

function formatDay(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}
function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}
function dayKey(iso: string) {
  return iso.slice(0, 10)
}

export default function AgendaScreen() {
  const [connectedIds, setConnectedIds] = useState<string[]>(() => calendarProviders.filter((p) => p.isConnected()).map((p) => p.id))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [appleUrlDraft, setAppleUrlDraft] = useState<string | null>(null)

  useEffect(() => {
    if (connectedIds.length > 0) loadEvents()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadEvents() {
    setLoading(true)
    setError(null)
    const connected = calendarProviders.filter((p) => p.isConnected())
    const results = await Promise.allSettled(connected.map((p) => p.listUpcomingEvents()))
    const merged: CalendarEvent[] = []
    const failures: string[] = []
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') merged.push(...r.value)
      else failures.push(`${connected[i].label}: ${r.reason instanceof Error ? r.reason.message : 'erreur'}`)
    })
    merged.sort((a, b) => a.start.localeCompare(b.start))
    setEvents(merged)
    setConnectedIds(calendarProviders.filter((p) => p.isConnected()).map((p) => p.id))
    if (failures.length > 0) setError(failures.join(' · '))
    setLoading(false)
  }

  async function handleConnect(providerId: string, input?: string) {
    const provider = calendarProviders.find((p) => p.id === providerId)
    if (!provider) return
    setError(null)
    setLoading(true)
    try {
      await provider.connect(input)
      setAppleUrlDraft(null)
      await loadEvents()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.')
      setLoading(false)
    }
  }

  function handleDisconnect(providerId: string) {
    const provider = calendarProviders.find((p) => p.id === providerId)
    if (!provider) return
    provider.disconnect()
    setConnectedIds(calendarProviders.filter((p) => p.isConnected()).map((p) => p.id))
    setEvents((prev) => prev.filter((e) => e.source !== providerId))
  }

  const groups: { day: string; events: CalendarEvent[] }[] = []
  for (const e of events) {
    const key = dayKey(e.start)
    const group = groups.find((g) => g.day === key)
    if (group) group.events.push(e)
    else groups.push({ day: key, events: [e] })
  }

  const anyConnected = connectedIds.length > 0

  return (
    <AppShell>
      <div className="bg-accent px-5 pb-5 pt-7 text-white">
        <div className="text-[13px] font-bold uppercase tracking-[0.14em] opacity-90">Vibe</div>
        <h1 className="mt-1 font-display text-2xl font-bold">Agenda</h1>
        <p className="mt-1 text-[12.5px] opacity-85">
          {anyConnected ? 'Tes prochains rendez-vous' : "Connecte un agenda pour voir ce qui t'attend"}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-2">
          {calendarProviders.map((p) => {
            const isConnected = connectedIds.includes(p.id)
            const showingAppleInput = p.id === 'apple' && appleUrlDraft !== null && !isConnected
            return (
              <div key={p.id} className="flex flex-col gap-2 rounded-[14px] border-[1.5px] border-line bg-card px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{p.icon}</span>
                  <span className="flex-1 text-[13px] font-semibold text-ink">{p.label}</span>
                  {isConnected ? (
                    <button onClick={() => handleDisconnect(p.id)} className="text-[11px] font-semibold text-muted underline-offset-2 hover:underline">
                      Déconnecter
                    </button>
                  ) : showingAppleInput ? (
                    <button onClick={() => setAppleUrlDraft(null)} className="text-[11px] font-semibold text-muted underline-offset-2 hover:underline">
                      Annuler
                    </button>
                  ) : (
                    <button
                      onClick={() => (p.id === 'apple' ? setAppleUrlDraft('') : handleConnect(p.id))}
                      disabled={loading}
                      className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-bold text-white disabled:bg-line disabled:text-muted"
                    >
                      Connecter
                    </button>
                  )}
                </div>
                {showingAppleInput && (
                  <div className="flex flex-col gap-1.5">
                    <p className="text-[11px] text-muted">
                      Réglages iCloud → Calendrier → partage public → copie le lien (commence par webcal:// ou https://).
                    </p>
                    <div className="flex gap-1.5">
                      <input
                        value={appleUrlDraft ?? ''}
                        onChange={(e) => setAppleUrlDraft(e.target.value)}
                        placeholder="webcal://p00-caldav.icloud.com/published/..."
                        className="flex-1 rounded-lg border-[1.5px] border-line bg-paper px-2.5 py-1.5 text-[12px] focus:border-accent focus:outline-none"
                      />
                      <button
                        onClick={() => handleConnect('apple', appleUrlDraft ?? '')}
                        disabled={loading || !appleUrlDraft?.trim()}
                        className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-bold text-white disabled:bg-line disabled:text-muted"
                      >
                        Valider
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {anyConnected && (
          <button onClick={loadEvents} disabled={loading} className="self-end text-[11px] font-semibold text-muted underline-offset-2 hover:underline">
            {loading ? 'Actualisation…' : '🔄 Actualiser'}
          </button>
        )}

        {error && (
          <div className="rounded-[14px] border-[1.5px] border-line bg-card p-3 text-[12px] text-muted">⚠️ {error}</div>
        )}

        {anyConnected && loading && events.length === 0 && <p className="py-8 text-center text-sm text-muted">Chargement de ton agenda…</p>}

        {anyConnected && !loading && groups.length === 0 && !error && (
          <p className="rounded-xl border border-dashed border-line bg-card p-4 text-center text-[13px] leading-relaxed text-muted">
            Aucun rendez-vous dans les 14 prochains jours.
          </p>
        )}

        {groups.map((g) => (
          <div key={g.day}>
            <SectionLabel>{formatDay(g.events[0].start)}</SectionLabel>
            <div className="flex flex-col gap-2">
              {g.events.map((e) => (
                <div key={`${e.source}-${e.id}`} className="flex items-center gap-2.5 rounded-[14px] border-[1.5px] border-line bg-card px-3.5 py-2.5">
                  <span className="font-display min-w-[46px] text-sm font-bold text-accent">
                    {e.allDay ? 'Jour' : formatTime(e.start)}
                  </span>
                  <span className="flex-1">
                    <span className="block text-[13px] font-semibold text-ink">{e.title}</span>
                    {e.location && <span className="block text-[11px] text-muted">{e.location}</span>}
                  </span>
                  <span className="text-sm" title={e.source === 'google' ? 'Google Agenda' : 'Outlook'}>
                    {e.source === 'google' ? '🔴' : '🔵'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  )
}
