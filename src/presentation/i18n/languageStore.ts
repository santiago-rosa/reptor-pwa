import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { safeLocalStorage } from '../stores/safeLocalStorage'
import { browserLanguages, detectLanguage, isLanguage, type Language } from './languages'

/**
 * The app language (P25.1). `chosen` is null until the user picks one in the profile menu: until
 * then the browser's language decides. Stored per device in localStorage, read synchronously so
 * the first paint is already in the right language. Like the display prefs, it is deliberately not
 * per user and not cleared in resetUserStores(): it describes the person holding the phone.
 */
export interface LanguageState {
  chosen: Language | null
  setLanguage: (language: Language) => void
}

export const LANGUAGE_KEY = 'reptor:language'

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      chosen: null,
      setLanguage: (language) => set({ chosen: language }),
    }),
    {
      name: LANGUAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => ({ chosen: s.chosen }),
      // A value from a future or broken build falls back to following the browser
      merge: (persisted, current) => {
        const chosen = (persisted as { chosen?: unknown } | undefined)?.chosen
        return { ...current, chosen: isLanguage(chosen) ? chosen : null }
      },
    }
  )
)

export const resolveLanguage = (chosen: Language | null): Language => chosen ?? detectLanguage(browserLanguages())
