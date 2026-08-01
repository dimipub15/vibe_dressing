import { useEffect, useMemo, useState } from 'react'
import AppShell from '../components/AppShell'
import SectionLabel from '../components/SectionLabel'
import { moodOf } from '../constants/catalog'
import { useAuth } from '../context/AuthContext'
import { dataService } from '../services/data'
import type { Outfit } from '../types'

export default function HistoryScreen() {
  const { user } = useAuth()
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    dataService.listOutfits(user.id).then((list) => {
      setOutfits(list.filter((o) => o.worn))
      setLoading(false)
    })
  }, [user])

  const stats = useMemo(() => {
    const counts = new Map<string, { name: string; photo: string | null; swatch: string; count: number }>()
    outfits.forEach((o) => {
      o.pieces.forEach((p) => {
        const entry = counts.get(p.id)
        if (entry) entry.count += 1
        else counts.set(p.id, { name: p.name, photo: p.photo, swatch: p.swatch, count: 1 })
      })
    })
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [outfits])

  return (
    <AppShell>
      <div className="bg-accent px-5 pb-5 pt-7 text-white">
        <div className="text-[13px] font-bold uppercase tracking-[0.14em] opacity-90">Vibe</div>
        <h1 className="mt-1 font-display text-2xl font-bold">Historique</h1>
        <p className="mt-1 text-[12.5px] opacity-85">
          {outfits.length > 0 ? `${outfits.length} tenue${outfits.length > 1 ? 's' : ''} portée${outfits.length > 1 ? 's' : ''}` : 'Rien porté pour le moment'}
        </p>
      </div>

      <div className="flex flex-col gap-5 p-4">
        {stats.length > 0 && (
          <div>
            <SectionLabel>Vêtements les plus portés</SectionLabel>
            <div className="flex flex-col gap-1.5">
              {stats.map((s) => (
                <div key={s.name} className="flex items-center gap-2.5 rounded-[14px] border border-line bg-card px-3 py-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line">
                    {s.photo ? <img src={s.photo} alt={s.name} className="h-full w-full object-cover" /> : <div className="h-full w-full" style={{ background: s.swatch }} />}
                  </div>
                  <span className="flex-1 text-[12.5px] font-medium">{s.name}</span>
                  <span className="text-[11px] font-bold text-accent">
                    {s.count}× porté{s.count > 1 ? 'e' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <SectionLabel>Tenues portées</SectionLabel>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted">Chargement…</p>
          ) : outfits.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-card p-4 text-center text-[13px] leading-relaxed text-muted">
              Dès que tu porteras une tenue suggérée, elle apparaîtra ici avec la date.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {outfits.map((o) => {
                const date = new Date(o.createdAt)
                const dateStr = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
                const names = o.pieces.map((p) => p.name).join(' + ')
                return (
                  <div key={o.id} className="flex items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 py-2.5">
                    <div className="flex gap-1">
                      {o.pieces.map((p) => (
                        <span key={p.id} className="flex h-[26px] w-[26px] items-center justify-center overflow-hidden rounded-md border border-line">
                          {p.photo ? <img src={p.photo} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full" style={{ background: p.swatch }} />}
                        </span>
                      ))}
                    </div>
                    <span className="flex-1 text-[11px] leading-tight">{names}</span>
                    <span className="whitespace-nowrap text-[10.5px] text-muted">
                      {moodOf(o.mood).emoji} {dateStr}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  )
}
