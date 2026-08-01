import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

type Mode = 'landing' | 'signup' | 'signin'

export default function AuthScreen() {
  const { user, loading, signUp, signIn } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('landing')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to="/journee" replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'signup') {
        await signUp(email, password, firstName)
      } else if (mode === 'signin') {
        await signIn(email, password)
      }
      navigate('/journee')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-10 bg-gradient-to-b from-[#f4a259] via-[#f7c873] to-[#fbe3b2] px-6 py-10 text-white">
      <div className="text-center">
        <img src="/pwa-192.png" alt="" className="mx-auto h-16 w-16 rounded-[18px] shadow-lg" />
        <div className="mt-3 text-sm font-bold uppercase tracking-[0.25em] opacity-90">Vibe</div>
        <h1 className="mt-3 font-display text-4xl font-bold leading-tight">
          Météo + Mood
          <br />= Tenue
        </h1>
        <p className="mt-3 text-sm opacity-90">
          L'app qui te dit quoi porter ce matin, selon la météo et ton humeur, avec les vêtements que tu as déjà.
        </p>
      </div>

      {mode === 'landing' && (
        <div className="flex w-full max-w-xs flex-col gap-3">
          <button
            onClick={() => setMode('signup')}
            className="rounded-2xl bg-ink px-4 py-4 font-display text-lg font-bold text-white shadow-lg transition hover:brightness-110"
          >
            Créer un compte
          </button>
          <button
            onClick={() => setMode('signin')}
            className="rounded-2xl border-2 border-white/70 bg-white/10 px-4 py-4 font-display text-lg font-bold text-white backdrop-blur transition hover:bg-white/20"
          >
            Se connecter
          </button>
        </div>
      )}

      {(mode === 'signup' || mode === 'signin') && (
        <form onSubmit={handleSubmit} className="flex w-full max-w-xs flex-col gap-3 rounded-3xl bg-white/95 p-5 text-ink shadow-xl">
          <h2 className="font-display text-lg font-bold text-ink">
            {mode === 'signup' ? 'Créer ton compte' : 'Se connecter'}
          </h2>
          {mode === 'signup' && (
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Prénom"
              required
              className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            required
            minLength={4}
            className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none"
          />
          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="mt-1 rounded-xl bg-accent px-4 py-3 font-display font-bold text-white transition hover:brightness-110 disabled:bg-line disabled:text-muted"
          >
            {submitting ? 'Un instant…' : mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signup' ? 'signin' : 'signup')
              setError(null)
            }}
            className="text-xs font-semibold text-muted underline-offset-2 hover:underline"
          >
            {mode === 'signup' ? 'Déjà un compte ? Se connecter' : "Pas encore de compte ? En créer un"}
          </button>
          <button
            type="button"
            onClick={() => setMode('landing')}
            className="text-xs text-muted"
          >
            ← Retour
          </button>
        </form>
      )}
    </div>
  )
}
