import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import SectionLabel from '../components/SectionLabel'
import { CATEGORIES } from '../constants/catalog'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { dataService } from '../services/data'
import type { Category, ClothingItem } from '../types'

export default function DressingScreen() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [items, setItems] = useState<ClothingItem[]>([])
  const [filter, setFilter] = useState<Category | 'tous'>('tous')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    dataService.listClothes(user.id).then((list) => {
      setItems(list)
      setLoading(false)
    })
  }, [user])

  async function handleRemove(id: string) {
    if (!user) return
    await dataService.removeClothingItem(user.id, id)
    setItems((prev) => prev.filter((i) => i.id !== id))
    toast('Pièce retirée du dressing.')
  }

  const filtered = filter === 'tous' ? items : items.filter((i) => i.category === filter)

  return (
    <AppShell>
      <div className="bg-accent px-5 pb-5 pt-7 text-white">
        <div className="text-[13px] font-bold uppercase tracking-[0.14em] opacity-90">Vibe</div>
        <h1 className="mt-1 font-display text-2xl font-bold">Mon dressing</h1>
        <p className="mt-1 text-[12.5px] opacity-85">
          {items.length > 0 ? `${items.length} pièce${items.length > 1 ? 's' : ''} cataloguée${items.length > 1 ? 's' : ''}` : 'Ajoute ta première pièce en photo'}
        </p>
      </div>

      <div className="flex flex-col gap-5 p-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilter('tous')}
            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition ${
              filter === 'tous' ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-ink'
            }`}
          >
            Tous
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition ${
                filter === c.id ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-ink'
              }`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>

        <div>
          <SectionLabel right={<span>{filtered.length} pièce{filtered.length > 1 ? 's' : ''}</span>}>Ta garde-robe</SectionLabel>

          {loading ? (
            <p className="py-8 text-center text-sm text-muted">Chargement…</p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={() => navigate('/dressing/ajouter')}
                className="flex min-h-[86px] flex-col items-center justify-center gap-0.5 rounded-[13px] border-[1.5px] border-dashed border-accent bg-accent-soft font-display text-2xl font-bold text-accent"
              >
                +<small className="font-sans text-[9px] font-semibold">Ajouter</small>
              </button>

              {filtered.map((item) => (
                <div key={item.id} className="relative rounded-[13px] border border-accent bg-card p-1.5 text-center">
                  <button
                    onClick={() => navigate(`/dressing/${item.id}/modifier`)}
                    title="Modifier"
                    className="block w-full text-left"
                  >
                    <div className="aspect-square overflow-hidden rounded-[9px] border border-black/5">
                      {item.photo ? (
                        <img src={item.photo} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-2xl" style={{ background: item.swatch }} />
                      )}
                    </div>
                    <div className="mt-1 line-clamp-2 text-[9px] font-semibold leading-tight">{item.name}</div>
                  </button>
                  <button
                    onClick={() => handleRemove(item.id)}
                    title="Retirer"
                    className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] leading-none text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <p className="mt-3 rounded-xl border border-dashed border-line bg-card p-4 text-center text-[13px] leading-relaxed text-muted">
              {filter === 'tous'
                ? 'Ton dressing est vide pour le moment. Ajoute quelques photos pour commencer à recevoir des suggestions de tenues.'
                : 'Aucune pièce dans cette catégorie pour le moment.'}
            </p>
          )}
          {!loading && filtered.length > 0 && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">Touche une pièce pour modifier sa catégorisation.</p>
          )}
        </div>
      </div>
    </AppShell>
  )
}
