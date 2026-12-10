import { useEffect } from 'react'
import { useLanguageStore, resolveLanguage } from './languageStore'
import { en, type Dictionary } from './dictionaries/en'
import { es } from './dictionaries/es'
import type { Language } from './languages'
import { localizedExerciseName } from './exerciseName'

export const DICTIONARIES: Record<Language, Dictionary> = { en, es }

/** The language in use: the user's choice, else the browser's. */
export const useLanguage = (): Language => resolveLanguage(useLanguageStore((s) => s.chosen))

/** The dictionary for the current language: `const t = useT(); t.nav.routines`. */
export const useT = (): Dictionary => DICTIONARIES[useLanguage()]

/**
 * Display name for anything carrying an exercise name and, for catalog exercises, its Spanish one:
 * an `Exercise` ({ name, nameEs }) or a routine/session exercise ({ exerciseName, exerciseNameEs }).
 */
export function useExerciseName() {
  const language = useLanguage()
  const fallback = DICTIONARIES[language].common.exercise
  return (ex: {
    name?: string | null
    nameEs?: string | null
    exerciseName?: string | null
    exerciseNameEs?: string | null
  }): string =>
    localizedExerciseName(
      { name: ex.exerciseName ?? ex.name, nameEs: ex.exerciseNameEs ?? ex.nameEs },
      language
    ) || fallback
}

/** Keeps <html lang> in step with the app language (screen readers, hyphenation, spellcheck). */
export function useDocumentLanguage() {
  const language = useLanguage()
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
}
