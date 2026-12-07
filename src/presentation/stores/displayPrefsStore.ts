import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { safeLocalStorage } from './safeLocalStorage'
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
