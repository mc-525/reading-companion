/**
 * Unified client-side storage layer.
 * All localStorage access goes through here — no scattered keys.
 */

// ─── Key registry ─────────────────────────────

export const STORE_KEYS = {
  PET_DATA: "forest-pet-data",
  PET_POS: "forest-pet-pos",
  WRITING_DRAFT: "forest-writing-draft",
  READING_STREAK: "forest-reading-streak",
  CUSTOM_EMOTIONS: "forest-custom-emotions",
  ONBOARDING_DONE: "forest-onboarding-done",
  QC_POS: "forest-qc-pos",
  THEME_PREVIEW: "forest-theme-preview",
  USER_PROFILE: "forest-user-profile",
} as const

export type StoreKey = (typeof STORE_KEYS)[keyof typeof STORE_KEYS]

// ─── Pet types ────────────────────────────────

export type PetType = "doll" | "cloud" | "fire" | "mushroom" | "flower" | "book"

export interface PetData {
  type: PetType
  xp: number
  level: number
  hunger: number
  happiness: number
  lastFed: number
}

export const DEFAULT_PET: PetData = {
  type: "doll",
  xp: 0,
  level: 1,
  hunger: 100,
  happiness: 80,
  lastFed: Date.now(),
}

export const XP_PER_LEVEL = 100

// ─── Generic get/set ──────────────────────────

function isBrowser() {
  return typeof window !== "undefined"
}

export function getItem<T>(key: StoreKey, fallback: T): T {
  if (!isBrowser()) return fallback
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function setItem<T>(key: StoreKey, value: T): void {
  if (!isBrowser()) return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or unavailable — silently fail
  }
}

export function removeItem(key: StoreKey): void {
  if (!isBrowser()) return
  try {
    localStorage.removeItem(key)
  } catch {}
}

// ─── Pet helpers ──────────────────────────────

export function loadPet(): PetData {
  return getItem<PetData>(STORE_KEYS.PET_DATA, { ...DEFAULT_PET, lastFed: Date.now() })
}

export function savePet(pet: PetData): void {
  setItem(STORE_KEYS.PET_DATA, pet)
}

export function addPetXp(amount: number): PetData {
  const pet = loadPet()
  pet.xp += amount
  while (pet.xp >= XP_PER_LEVEL) {
    pet.xp -= XP_PER_LEVEL
    pet.level += 1
  }
  savePet(pet)
  if (isBrowser()) {
    window.dispatchEvent(new CustomEvent("pet-xp-update", { detail: pet }))
  }
  return pet
}

// ─── Streak helpers ───────────────────────────

export function getStreakData(): { streak: number; dates: string[]; todayDone: boolean } {
  const dates = getItem<string[]>(STORE_KEYS.READING_STREAK, [])
  const today = new Date().toISOString().split("T")[0]
  return { streak: calcStreak(dates), dates, todayDone: dates.includes(today) }
}

export function markToday(): string[] {
  const dates = getItem<string[]>(STORE_KEYS.READING_STREAK, [])
  const today = new Date().toISOString().split("T")[0]
  if (!dates.includes(today)) {
    dates.push(today)
    setItem(STORE_KEYS.READING_STREAK, dates)
  }
  return dates
}

function calcStreak(dates: string[]): number {
  if (dates.length === 0) return 0
  const unique = [...new Set(dates)].sort((a, b) => b.localeCompare(a))
  let streak = 0
  const today = new Date()
  const checkDate = new Date(today)

  for (const d of unique) {
    const expected = checkDate.toISOString().split("T")[0]
    if (d === expected) {
      streak++
      checkDate.setDate(checkDate.getDate() - 1)
    } else if (streak === 0) {
      checkDate.setDate(checkDate.getDate() - 1)
      if (d === checkDate.toISOString().split("T")[0]) {
        streak++
        checkDate.setDate(checkDate.getDate() - 1)
      } else break
    } else break
  }
  return streak
}

// ─── Position helpers ─────────────────────────

export interface Position {
  x: number
  y: number
}

export function getPetPosition(): Position {
  return getItem<Position>(STORE_KEYS.PET_POS, {
    x: typeof window !== "undefined" ? window.innerWidth - 120 : 100,
    y: typeof window !== "undefined" ? window.innerHeight - 140 : 100,
  })
}

export function savePetPosition(pos: Position): void {
  setItem(STORE_KEYS.PET_POS, pos)
}

export function getQCPosition(): Position {
  return getItem<Position>(STORE_KEYS.QC_POS, {
    x: 16,
    y: typeof window !== "undefined" ? window.innerHeight - 80 : 100,
  })
}

export function saveQCPosition(pos: Position): void {
  setItem(STORE_KEYS.QC_POS, pos)
}

// ─── Writing draft ────────────────────────────

export function getWritingDraft(): string {
  return getItem<string>(STORE_KEYS.WRITING_DRAFT, "")
}

export function saveWritingDraft(content: string): void {
  setItem(STORE_KEYS.WRITING_DRAFT, content)
}

// ─── Onboarding ───────────────────────────────

export function isOnboardingDone(): boolean {
  return getItem<boolean>(STORE_KEYS.ONBOARDING_DONE, false)
}

export function markOnboardingDone(): void {
  setItem(STORE_KEYS.ONBOARDING_DONE, true)
}

// ─── Custom emotions ──────────────────────────

export interface CustomEmotion {
  emoji: string
  label: string
}

export function getCustomEmotions(): CustomEmotion[] {
  return getItem<CustomEmotion[]>(STORE_KEYS.CUSTOM_EMOTIONS, [])
}

export function saveCustomEmotions(emotions: CustomEmotion[]): void {
  setItem(STORE_KEYS.CUSTOM_EMOTIONS, emotions)
}

// ─── User profile ─────────────────────────────

export interface UserProfile {
  name: string
  avatar: string
  bio: string
  email: string
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: "Maggie",
  avatar: "M",
  bio: "在知识的田野中漫步",
  email: "",
}

export function getUserProfile(): UserProfile {
  return getItem<UserProfile>(STORE_KEYS.USER_PROFILE, { ...DEFAULT_USER_PROFILE })
}

export function saveUserProfile(profile: UserProfile): void {
  setItem(STORE_KEYS.USER_PROFILE, profile)
}
