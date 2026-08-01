import type {
  AgendaEvent,
  ClothingItem,
  MoodId,
  Outfit,
  OutfitFeedback,
  UserProfile,
} from '../../types'
import type { DataService } from './DataService'

/**
 * Temporary local backend so every screen works before Firebase is wired up.
 * Storage shape intentionally mirrors what the Firestore collections will look
 * like (per-user documents) to keep the future migration mechanical.
 */

const AUTH_USERS_KEY = 'vibe:auth:users'
const AUTH_PASSWORDS_KEY = 'vibe:auth:passwords'
const SESSION_KEY = 'vibe:auth:session'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value))
}
function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

const clothesKey = (userId: string) => `vibe:${userId}:clothes`
const agendaKey = (userId: string, dateKey: string) => `vibe:${userId}:agenda:${dateKey}`
const moodKey = (userId: string, dateKey: string) => `vibe:${userId}:mood:${dateKey}`
const outfitsKey = (userId: string) => `vibe:${userId}:outfits`

type AuthListener = (user: UserProfile | null) => void
const listeners = new Set<AuthListener>()
function notifyAuth(user: UserProfile | null) {
  listeners.forEach((cb) => cb(user))
}

export const localStorageService: DataService = {
  // ---------- Auth ----------
  async signUp(email, password, firstName) {
    const users = read<Record<string, UserProfile>>(AUTH_USERS_KEY, {})
    const normalized = email.trim().toLowerCase()
    if (users[normalized]) {
      throw new Error('Un compte existe déjà avec cet email.')
    }
    const user: UserProfile = {
      id: uid('user'),
      email: normalized,
      firstName: firstName.trim(),
      photoURL: null,
      city: null,
    }
    users[normalized] = user
    write(AUTH_USERS_KEY, users)
    const passwords = read<Record<string, string>>(AUTH_PASSWORDS_KEY, {})
    passwords[normalized] = password
    write(AUTH_PASSWORDS_KEY, passwords)
    localStorage.setItem(SESSION_KEY, user.id)
    notifyAuth(user)
    return user
  },

  async signIn(email, password) {
    const normalized = email.trim().toLowerCase()
    const users = read<Record<string, UserProfile>>(AUTH_USERS_KEY, {})
    const passwords = read<Record<string, string>>(AUTH_PASSWORDS_KEY, {})
    const user = users[normalized]
    if (!user || passwords[normalized] !== password) {
      throw new Error('Email ou mot de passe incorrect.')
    }
    localStorage.setItem(SESSION_KEY, user.id)
    notifyAuth(user)
    return user
  },

  async signOutUser() {
    localStorage.removeItem(SESSION_KEY)
    notifyAuth(null)
  },

  getCurrentUser() {
    const sessionId = localStorage.getItem(SESSION_KEY)
    if (!sessionId) return null
    const users = read<Record<string, UserProfile>>(AUTH_USERS_KEY, {})
    return Object.values(users).find((u) => u.id === sessionId) ?? null
  },

  onAuthChange(cb) {
    listeners.add(cb)
    cb(localStorageService.getCurrentUser())
    return () => listeners.delete(cb)
  },

  async updateProfile(userId, patch) {
    const users = read<Record<string, UserProfile>>(AUTH_USERS_KEY, {})
    const entry = Object.entries(users).find(([, u]) => u.id === userId)
    if (!entry) throw new Error('Utilisateur introuvable.')
    const [key, user] = entry
    const updated = { ...user, ...patch }
    users[key] = updated
    write(AUTH_USERS_KEY, users)
    notifyAuth(updated)
    return updated
  },

  // ---------- Dressing ----------
  async listClothes(userId) {
    return read<ClothingItem[]>(clothesKey(userId), [])
  },

  async getClothingItem(userId, itemId) {
    const list = read<ClothingItem[]>(clothesKey(userId), [])
    return list.find((i) => i.id === itemId) ?? null
  },

  async addClothingItem(userId, item) {
    const list = read<ClothingItem[]>(clothesKey(userId), [])
    const created: ClothingItem = {
      ...item,
      id: uid('item'),
      userId,
      createdAt: new Date().toISOString(),
    }
    list.unshift(created)
    write(clothesKey(userId), list)
    return created
  },

  async updateClothingItem(userId, itemId, patch) {
    const list = read<ClothingItem[]>(clothesKey(userId), [])
    write(
      clothesKey(userId),
      list.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
    )
  },

  async removeClothingItem(userId, itemId) {
    const list = read<ClothingItem[]>(clothesKey(userId), [])
    write(
      clothesKey(userId),
      list.filter((i) => i.id !== itemId),
    )
  },

  // ---------- Agenda ----------
  async listAgenda(userId, dateKey) {
    return read<AgendaEvent[]>(agendaKey(userId, dateKey), [])
  },

  async addAgendaEvent(userId, dateKey, event) {
    const list = read<AgendaEvent[]>(agendaKey(userId, dateKey), [])
    const created: AgendaEvent = { ...event, id: uid('evt'), userId, dateKey }
    list.push(created)
    list.sort((a, b) => a.time.localeCompare(b.time))
    write(agendaKey(userId, dateKey), list)
    return created
  },

  async toggleAgendaEvent(userId, dateKey, eventId) {
    const list = read<AgendaEvent[]>(agendaKey(userId, dateKey), [])
    write(
      agendaKey(userId, dateKey),
      list.map((e) => (e.id === eventId ? { ...e, included: !e.included } : e)),
    )
  },

  async updateAgendaEvent(userId, dateKey, eventId, patch) {
    const list = read<AgendaEvent[]>(agendaKey(userId, dateKey), [])
    const updated = list.map((e) => (e.id === eventId ? { ...e, ...patch } : e))
    updated.sort((a, b) => a.time.localeCompare(b.time))
    write(agendaKey(userId, dateKey), updated)
  },

  async removeAgendaEvent(userId, dateKey, eventId) {
    const list = read<AgendaEvent[]>(agendaKey(userId, dateKey), [])
    write(
      agendaKey(userId, dateKey),
      list.filter((e) => e.id !== eventId),
    )
  },

  // ---------- Humeur ----------
  async setTodayMood(userId, dateKey, mood) {
    write(moodKey(userId, dateKey), mood)
  },

  async getTodayMood(userId, dateKey) {
    return read<MoodId | null>(moodKey(userId, dateKey), null)
  },

  // ---------- Tenues ----------
  async listOutfits(userId) {
    return read<Outfit[]>(outfitsKey(userId), [])
  },

  async createOutfit(userId, outfit) {
    const list = read<Outfit[]>(outfitsKey(userId), [])
    const created: Outfit = { ...outfit, id: uid('outfit'), userId, createdAt: new Date().toISOString() }
    list.unshift(created)
    write(outfitsKey(userId), list)
    return created
  },

  async setOutfitFeedback(userId, outfitId, feedback: OutfitFeedback) {
    const list = read<Outfit[]>(outfitsKey(userId), [])
    write(
      outfitsKey(userId),
      list.map((o) => (o.id === outfitId ? { ...o, feedback } : o)),
    )
  },

  async markOutfitWorn(userId, outfitId) {
    const list = read<Outfit[]>(outfitsKey(userId), [])
    write(
      outfitsKey(userId),
      list.map((o) => (o.id === outfitId ? { ...o, worn: true } : o)),
    )
  },
}
