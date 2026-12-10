import { useEffect } from 'react'
import { useLanguageStore, resolveLanguage } from './languageStore'
import { DICTIONARIES, type Dictionary } from './dictionaries'
import type { Language } from './languages'
import { localizedExerciseName } from './exerciseName'
import { errorText } from './errors'

export { DICTIONARIES }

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

/** Keeps <html lang> and the tab title in step with the app language (screen readers, spellcheck). */
export function useDocumentLanguage() {
  const language = useLanguage()
  useEffect(() => {
    document.documentElement.lang = language
    document.title = DICTIONARIES[language].app.title
  }, [language])
}

/** `const errorOf = useErrorText(); errorOf(err)`: an error (or stored error string) in the user's language. */
export function useErrorText() {
  const t = useT()
  return (err: unknown): string => errorText(err, t)
}
