import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import { isTextSize, type TextSize } from '../utils/textSize'

/**
 * Device display preferences. Stored per device in localStorage (read synchronously, so the
 * workout screen opens at the right size with no flash). Deliberately NOT per user and not
 * cleared in resetUserStores(): it describes the phone and the person holding it, not the account.
 */
export interface DisplayPrefsState {
  workoutTextSize: TextSize
  setWorkoutTextSize: (size: TextSize) => void
}

export const DISPLAY_PREFS_KEY = 'reptor:display-prefs'

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch {
      // storage unavailable (e.g. private mode quota): the choice lasts until reload
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name)
    } catch {
      // ignore
    }
  },
}

export const useDisplayPrefsStore = create<DisplayPrefsState>()(
  persist(
    (set) => ({
      workoutTextSize: 'normal',
      setWorkoutTextSize: (size) => set({ workoutTextSize: size }),
    }),
    {
      name: DISPLAY_PREFS_KEY,
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => ({ workoutTextSize: s.workoutTextSize }),
      // A stored value from a future or broken build falls back to Normal
      merge: (persisted, current) => {
        const size = (persisted as { workoutTextSize?: unknown } | undefined)?.workoutTextSize
        return { ...current, workoutTextSize: isTextSize(size) ? size : current.workoutTextSize }
      },
    }
  )
)
