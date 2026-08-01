import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { auth, db } from '../firebase/config'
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
 * Real backend — Firebase Auth for accounts, Firestore for everything else.
 * Photos are stored as compressed base64 data URLs directly on the Firestore
 * document (Cloud Storage needs the paid Blaze plan; a compressed photo is
 * 15-40KB, well under Firestore's 1MB document limit) rather than uploaded
 * to Cloud Storage — keeps the project on the free Spark plan.
 */

/** Firestore rejects `undefined` field values (unlike JSON.stringify, which just drops them). */
function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T
}

function userDocRef(userId: string) {
  return doc(db, 'users', userId)
}

async function loadProfile(userId: string): Promise<UserProfile> {
  const snap = await getDoc(userDocRef(userId))
  const data = snap.data() as Omit<UserProfile, 'id'> | undefined
  return { id: userId, email: data?.email ?? '', firstName: data?.firstName ?? '', photoURL: data?.photoURL ?? null, city: data?.city ?? null }
}

let authListeners: ((user: UserProfile | null) => void)[] = []
onAuthStateChanged(auth, async (fbUser: User | null) => {
  const profile = fbUser ? await loadProfile(fbUser.uid) : null
  authListeners.forEach((cb) => cb(profile))
})

export const firebaseService: DataService = {
  // ---------- Auth ----------
  async signUp(email, password, firstName) {
    const normalized = email.trim().toLowerCase()
    const cred = await createUserWithEmailAndPassword(auth, normalized, password)
    const profile: UserProfile = { id: cred.user.uid, email: normalized, firstName: firstName.trim(), photoURL: null, city: null }
    await setDoc(userDocRef(cred.user.uid), { email: profile.email, firstName: profile.firstName, photoURL: null, city: null })
    return profile
  },

  async signIn(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
    return loadProfile(cred.user.uid)
  },

  async signOutUser() {
    await signOut(auth)
  },

  getCurrentUser() {
    // Firebase Auth resolves asynchronously; screens rely on onAuthChange for the initial value.
    return null
  },

  onAuthChange(cb) {
    authListeners.push(cb)
    return () => {
      authListeners = authListeners.filter((l) => l !== cb)
    }
  },

  async updateProfile(userId, patch) {
    await updateDoc(userDocRef(userId), patch)
    return loadProfile(userId)
  },

  // ---------- Dressing ----------
  async listClothes(userId) {
    const snap = await getDocs(query(collection(db, 'users', userId, 'clothes'), orderBy('createdAt', 'desc')))
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ClothingItem)
  },

  async getClothingItem(userId, itemId) {
    const snap = await getDoc(doc(db, 'users', userId, 'clothes', itemId))
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as ClothingItem) : null
  },

  async addClothingItem(userId, item) {
    const ref_ = doc(collection(db, 'users', userId, 'clothes'))
    const created: ClothingItem = { ...item, id: ref_.id, userId, createdAt: new Date().toISOString() }
    await setDoc(ref_, stripUndefined(created))
    return created
  },

  async updateClothingItem(userId, itemId, patch) {
    await updateDoc(doc(db, 'users', userId, 'clothes', itemId), stripUndefined(patch))
  },

  async removeClothingItem(userId, itemId) {
    await deleteDoc(doc(db, 'users', userId, 'clothes', itemId))
  },

  // ---------- Agenda ----------
  // Events live under a per-day subcollection (users/{uid}/agendaDays/{dateKey}/events)
  // so listing "today" is a plain orderBy with no composite index required.
  async listAgenda(userId, dateKey) {
    const snap = await getDocs(
      query(collection(db, 'users', userId, 'agendaDays', dateKey, 'events'), orderBy('time')),
    )
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AgendaEvent)
  },

  async addAgendaEvent(userId, dateKey, event) {
    const ref_ = doc(collection(db, 'users', userId, 'agendaDays', dateKey, 'events'))
    const created: AgendaEvent = { ...event, id: ref_.id, userId, dateKey }
    await setDoc(ref_, stripUndefined(created))
    return created
  },

  async toggleAgendaEvent(userId, dateKey, eventId) {
    const ref_ = doc(db, 'users', userId, 'agendaDays', dateKey, 'events', eventId)
    const snap = await getDoc(ref_)
    const current = snap.data() as AgendaEvent | undefined
    await updateDoc(ref_, { included: !(current?.included ?? false) })
  },

  async updateAgendaEvent(userId, dateKey, eventId, patch) {
    const ref_ = doc(db, 'users', userId, 'agendaDays', dateKey, 'events', eventId)
    await updateDoc(ref_, stripUndefined(patch))
  },

  async removeAgendaEvent(userId, dateKey, eventId) {
    await deleteDoc(doc(db, 'users', userId, 'agendaDays', dateKey, 'events', eventId))
  },

  // ---------- Humeur ----------
  async setTodayMood(userId, dateKey, mood) {
    await setDoc(doc(db, 'users', userId, 'moods', dateKey), { mood, dateKey })
  },

  async getTodayMood(userId, dateKey) {
    const snap = await getDoc(doc(db, 'users', userId, 'moods', dateKey))
    return (snap.data()?.mood as MoodId | undefined) ?? null
  },

  // ---------- Tenues ----------
  async listOutfits(userId) {
    const snap = await getDocs(query(collection(db, 'users', userId, 'outfits'), orderBy('createdAt', 'desc')))
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Outfit)
  },

  async createOutfit(userId, outfit) {
    const ref_ = doc(collection(db, 'users', userId, 'outfits'))
    const created: Outfit = { ...outfit, id: ref_.id, userId, createdAt: new Date().toISOString() }
    await setDoc(ref_, created)
    return created
  },

  async setOutfitFeedback(userId, outfitId, feedback: OutfitFeedback) {
    await updateDoc(doc(db, 'users', userId, 'outfits', outfitId), { feedback })
  },

  async markOutfitWorn(userId, outfitId) {
    await updateDoc(doc(db, 'users', userId, 'outfits', outfitId), { worn: true })
  },
}
