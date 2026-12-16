import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { safeLocalStorage } from './safeLocalStorage'
import { isTextSize, type TextSize } from '../utils/textSize'
import { DEFAULT_THEME_CHOICE, isThemeChoice, type ThemeChoice } from '../utils/theme'

/**
 * Device display preferences. Stored per device in localStorage (read synchronously, so the
 * workout screen opens at the right size with no flash). Deliberately NOT per user and not
 * cleared in resetUserStores(): it describes the phone and the person holding it, not the account.
 * index.html reads `theme` straight from this key before first paint (P32.2), so keep its shape.
 */
export interface DisplayPrefsState {
  workoutTextSize: TextSize
  setWorkoutTextSize: (size: TextSize) => void
  theme: ThemeChoice
  setTheme: (theme: ThemeChoice) => void
}

export const DISPLAY_PREFS_KEY = 'reptor:display-prefs'

export const useDisplayPrefsStore = create<DisplayPrefsState>()(
  persist(
    (set) => ({
      workoutTextSize: 'normal',
      setWorkoutTextSize: (size) => set({ workoutTextSize: size }),
      theme: DEFAULT_THEME_CHOICE,
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: DISPLAY_PREFS_KEY,
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => ({ workoutTextSize: s.workoutTextSize, theme: s.theme }),
      // A stored value from a future or broken build falls back to the default
      merge: (persisted, current) => {
        const stored = persisted as { workoutTextSize?: unknown; theme?: unknown } | undefined
        return {
          ...current,
          workoutTextSize: isTextSize(stored?.workoutTextSize) ? stored.workoutTextSize : current.workoutTextSize,
          theme: isThemeChoice(stored?.theme) ? stored.theme : current.theme,
        }
      },
    }
  )
)
