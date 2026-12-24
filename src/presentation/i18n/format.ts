import { LOCALE_TAG, type Language } from './languages'

/** Pure locale formatters (P25.1): they take the language, so utilities and tests can call them directly. */
export const formatNumber = (value: number, language: Language, options?: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat(LOCALE_TAG[language], options).format(value)

export const formatDate = (
  value: Date | string | number,
  language: Language,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
): string => new Intl.DateTimeFormat(LOCALE_TAG[language], options).format(new Date(value))

/** An amount in the coach's currency (Epic 42): no cents when it's a whole number */
export const formatMoney = (amount: number, currency: string, language: Language): string => {
  const cents = Number.isInteger(amount) ? 0 : 2
  return formatNumber(amount, language, { style: 'currency', currency, minimumFractionDigits: cents, maximumFractionDigits: cents })
}

/** A currency's name in the user's language, e.g. "Argentine Peso"; the code if unknown */
export const currencyName = (currency: string, language: Language): string => {
  try {
    return new Intl.DisplayNames(LOCALE_TAG[language], { type: 'currency' }).of(currency) ?? currency
  } catch {
    return currency
  }
}
