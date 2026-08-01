import type {
  AgendaEvent,
  ClothingItem,
  MoodId,
  Outfit,
  OutfitFeedback,
  UserProfile,
} from '../../types'

/**
 * Contract shared by every backend implementation (localStorage today, Firebase later).
 * Screens only ever talk to this interface — swapping the implementation in
 * services/data/index.ts is the only change needed to go live on Firebase.
 */
export interface DataService {
  // --- Auth ---
  signUp(email: string, password: string, firstName: string): Promise<UserProfile>
  signIn(email: string, password: string): Promise<UserProfile>
  signOutUser(): Promise<void>
  getCurrentUser(): UserProfile | null
  onAuthChange(cb: (user: UserProfile | null) => void): () => void
  updateProfile(userId: string, patch: Partial<Omit<UserProfile, 'id'>>): Promise<UserProfile>

  // --- Dressing (Vêtements) ---
  listClothes(userId: string): Promise<ClothingItem[]>
  getClothingItem(userId: string, itemId: string): Promise<ClothingItem | null>
  addClothingItem(
    userId: string,
    item: Omit<ClothingItem, 'id' | 'userId' | 'createdAt'>,
  ): Promise<ClothingItem>
  updateClothingItem(
    userId: string,
    itemId: string,
    patch: Partial<Omit<ClothingItem, 'id' | 'userId' | 'createdAt'>>,
  ): Promise<void>
  removeClothingItem(userId: string, itemId: string): Promise<void>

  // --- Agenda du jour ---
  listAgenda(userId: string, dateKey: string): Promise<AgendaEvent[]>
  addAgendaEvent(
    userId: string,
    dateKey: string,
    event: Omit<AgendaEvent, 'id' | 'userId' | 'dateKey'>,
  ): Promise<AgendaEvent>
  toggleAgendaEvent(userId: string, dateKey: string, eventId: string): Promise<void>
  updateAgendaEvent(
    userId: string,
    dateKey: string,
    eventId: string,
    patch: Partial<Pick<AgendaEvent, 'time' | 'title' | 'impact' | 'externalEventId' | 'externalProvider'>>,
  ): Promise<void>
  removeAgendaEvent(userId: string, dateKey: string, eventId: string): Promise<void>

  // --- Humeur du jour ---
  setTodayMood(userId: string, dateKey: string, mood: MoodId): Promise<void>
  getTodayMood(userId: string, dateKey: string): Promise<MoodId | null>

  // --- Tenues (suggestions + historique) ---
  listOutfits(userId: string): Promise<Outfit[]>
  createOutfit(userId: string, outfit: Omit<Outfit, 'id' | 'userId' | 'createdAt'>): Promise<Outfit>
  setOutfitFeedback(userId: string, outfitId: string, feedback: OutfitFeedback): Promise<void>
  markOutfitWorn(userId: string, outfitId: string): Promise<void>
}
