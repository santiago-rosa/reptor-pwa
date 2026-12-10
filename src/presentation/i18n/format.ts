import { LOCALE_TAG, type Language } from './languages'

/** Pure locale formatters (P25.1): they take the language, so utilities and tests can call them directly. */
export const formatNumber = (value: number, language: Language, options?: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat(LOCALE_TAG[language], options).format(value)

export const formatDate = (
  value: Date | string | number,
  language: Language,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
): string => new Intl.DateTimeFormat(LOCALE_TAG[language], options).format(new Date(value))
