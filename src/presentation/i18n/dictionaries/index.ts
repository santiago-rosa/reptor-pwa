import { en, type Dictionary } from './en'
import { es } from './es'
import type { Language } from '../languages'
import { useLanguageStore, resolveLanguage } from '../languageStore'

export type { Dictionary }

export const DICTIONARIES: Record<Language, Dictionary> = { en, es }

/** The dictionary in use right now, for code outside React (stores, toasts). Components use `useT()`. */
export const currentDictionary = (): Dictionary => DICTIONARIES[resolveLanguage(useLanguageStore.getState().chosen)]
