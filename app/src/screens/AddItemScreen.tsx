import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import MultiPillGroup from '../components/MultiPillGroup'
import PillGroup from '../components/PillGroup'
import { CATEGORIES, COLOR_FAMILIES, STYLES, WARMTHS, colorFamilyOf } from '../constants/catalog'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { dataService } from '../services/data'
import { analyzeItemPhoto } from '../services/vision/geminiVision'
import type { Category, ColorFamily, Style, Warmth } from '../types'
import { suggestCategory } from '../utils/aiCategorize'
import { compressPhoto } from '../utils/photo'
import { cutoutAndEnhance } from '../utils/photoEnhance'

function asArray<T>(v: T | T[] | undefined): T[] {
  if (v === undefined) return []
  return Array.isArray(v) ? v : [v]
}

export default function AddItemScreen() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { id: editingId } = useParams<{ id: string }>()
  const isEditing = !!editingId
  const fileInput = useRef<HTMLInputElement>(null)

  const [loadingItem, setLoadingItem] = useState(isEditing)
  const [existingPhoto, setExistingPhoto] = useState<string | null>(null)
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null)
  const [enhancedPhoto, setEnhancedPhoto] = useState<string | null>(null)
  const [selectedVersion, setSelectedVersion] = useState<'original' | 'enhanced'>('enhanced')
  const [enhancing, setEnhancing] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category | null>(null)
  const [warmth, setWarmth] = useState<Warmth[]>([])
  const [style, setStyle] = useState<Style[]>([])
  const [colorFamily, setColorFamily] = useState<ColorFamily | null>(null)
  const [saving, setSaving] = useState(false)
  const [aiSuggested, setAiSuggested] = useState(false)

  useEffect(() => {
    if (!isEditing || !user || !editingId) return
    dataService.getClothingItem(user.id, editingId).then((item) => {
      if (!item) {
        toast("Ce vêtement n'existe plus.")
        navigate('/dressing')
        return
      }
      setName(item.name)
      setCategory(item.category)
      setWarmth(asArray(item.warmth))
      setStyle(asArray(item.style))
      setColorFamily(item.colorFamily)
      setExistingPhoto(item.photo)
      setLoadingItem(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, user, editingId])

  const newPhoto = selectedVersion === 'enhanced' ? (enhancedPhoto ?? originalPhoto) : originalPhoto
  const photo = newPhoto ?? existingPhoto
  const canSave = photo && name.trim() && category && warmth.length > 0 && style.length > 0 && colorFamily

  async function handleFile(file: File | undefined) {
    if (!file) return
    setEnhancing(true)
    setOriginalPhoto(null)
    setEnhancedPhoto(null)
    setAiSuggested(false)
    const [originalResult, enhancedResult] = await Promise.allSettled([compressPhoto(file), cutoutAndEnhance(file)])
    setEnhancing(false)

    if (originalResult.status === 'fulfilled') setOriginalPhoto(originalResult.value)
    else {
      toast("Impossible de lire cette photo, réessaie.")
      return
    }

    let photoForAi = originalResult.value
    if (enhancedResult.status === 'fulfilled') {
      setEnhancedPhoto(enhancedResult.value.photo)
      setSelectedVersion('enhanced')
      photoForAi = enhancedResult.value.photo
      if (enhancedResult.value.colorGuess) {
        setColorFamily(enhancedResult.value.colorGuess)
        setAiSuggested(true)
      }
    } else {
      setSelectedVersion('original')
    }

    // Analyse visuelle en arrière-plan — ne bloque pas le formulaire, s'applique dès que ça
    // répond. Gemini (vision, serveur) est prioritaire : il donne catégorie + couleur + chaleur
    // + style en un seul appel. S'il échoue (hors-ligne, quota gratuit dépassé, clé absente en
    // dev), on retombe sur le CLIP local (catégorie seule, moins précis mais 100% offline).
    analyzeItemPhoto(photoForAi).then((analysis) => {
      if (analysis) {
        setCategory(analysis.category)
        setColorFamily(analysis.colorFamily)
        setWarmth(analysis.warmth)
        setStyle(analysis.style)
        setAiSuggested(true)
        return
      }
      suggestCategory(photoForAi).then((guess) => {
        if (guess) {
          setCategory(guess)
          setAiSuggested(true)
        }
      })
    })
  }

  function handleCategoryChange(value: Category | null) {
    setCategory(value)
    setAiSuggested(false)
  }

  function handleColorChange(value: ColorFamily | null) {
    setColorFamily(value)
    setAiSuggested(false)
  }

  async function handleSave() {
    if (!user || !canSave || !category || warmth.length === 0 || style.length === 0 || !colorFamily) return
    setSaving(true)
    const fam = colorFamilyOf(colorFamily)
    const payload = {
      name: name.trim(),
      photo,
      category,
      warmth,
      style,
      colorFamily,
      vivid: fam.vivid,
      swatch: fam.swatch,
      rainOk: category === 'chaussures' ? true : undefined,
    }
    try {
      if (isEditing && editingId) {
        await dataService.updateClothingItem(user.id, editingId, payload)
        toast(`« ${name.trim()} » mis à jour ! 👌`)
      } else {
        await dataService.addClothingItem(user.id, payload)
        toast(`« ${name.trim()} » ajouté à ton dressing ! 👌`)
      }
      navigate('/dressing')
    } catch (err) {
      toast(err instanceof Error ? err.message : "Impossible d'enregistrer, réessaie.")
    } finally {
      setSaving(false)
    }
  }

  if (loadingItem) {
    return (
      <AppShell showNav={false}>
        <div className="p-8 text-center text-sm text-muted">Chargement…</div>
      </AppShell>
    )
  }

  return (
    <AppShell showNav={false}>
      <div className="flex items-center gap-3 border-b border-line px-4 py-4">
        <button onClick={() => navigate('/dressing')} className="text-xl text-muted" aria-label="Retour">
          ←
        </button>
        <div>
          <h1 className="font-display text-lg font-bold">{isEditing ? 'Modifier le vêtement' : 'Ajouter un vêtement'}</h1>
          <p className="text-[11px] text-muted">{isEditing ? 'Modifiable autant de fois que tu veux' : 'Objectif : moins de 20 secondes'}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div
          onClick={() => !enhancing && fileInput.current?.click()}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed border-line p-4 text-center text-muted transition hover:border-accent hover:text-accent"
        >
          {enhancing ? (
            <span className="py-4 text-[12.5px]">✨ Détourage en cours… (un peu plus long la première fois)</span>
          ) : photo ? (
            <>
              <img src={photo} alt="Aperçu" className="max-h-[130px] max-w-[130px] rounded-xl object-cover" />
              <span className="text-[11px]">Touche pour changer de photo</span>
            </>
          ) : (
            <span className="text-[12.5px]">📷 Prendre une photo ou choisir dans la galerie</span>
          )}
        </div>
        {!enhancing && originalPhoto && enhancedPhoto && (
          <div className="-mt-2 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedVersion('original')}
              className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-[11.5px] font-semibold transition ${
                selectedVersion === 'original' ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-ink'
              }`}
            >
              Photo originale
            </button>
            <button
              type="button"
              onClick={() => setSelectedVersion('enhanced')}
              className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-[11.5px] font-semibold transition ${
                selectedVersion === 'enhanced' ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-ink'
              }`}
            >
              ✨ Photo détourée
            </button>
          </div>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="Nom (ex. Chemise bleue)"
          className="w-full rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none"
        />

        <div>
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">
            Catégorie
            {aiSuggested && <span className="ml-1.5 normal-case font-medium text-accent">✨ suggestion IA — vérifie et corrige si besoin</span>}
          </div>
          <PillGroup options={CATEGORIES.map((c) => ({ id: c.id, label: c.label, emoji: c.emoji }))} value={category} onChange={handleCategoryChange} />
        </div>
        <div>
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">Chaleur <span className="normal-case font-medium text-muted/70">(plusieurs possibles)</span></div>
          <MultiPillGroup options={WARMTHS} value={warmth} onChange={setWarmth} />
        </div>
        <div>
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">Style <span className="normal-case font-medium text-muted/70">(plusieurs possibles)</span></div>
          <MultiPillGroup options={STYLES} value={style} onChange={setStyle} />
        </div>
        <div>
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">Couleur dominante</div>
          <PillGroup options={COLOR_FAMILIES} value={colorFamily} onChange={handleColorChange} />
        </div>

        <div className="mt-1 flex gap-2">
          <button
            onClick={() => navigate('/dressing')}
            className="flex-1 rounded-xl border-[1.5px] border-line bg-card py-3 text-[13px] font-bold text-ink"
          >
            Annuler
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="flex-[2] rounded-xl bg-accent py-3 text-[13px] font-bold text-white transition disabled:bg-line disabled:text-muted"
          >
            {saving ? (isEditing ? 'Enregistrement…' : 'Ajout…') : isEditing ? 'Enregistrer les modifications' : 'Ajouter au dressing'}
          </button>
        </div>
      </div>
    </AppShell>
  )
}
