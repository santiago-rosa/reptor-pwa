import type { Language } from './languages'

/**
 * The name to show for an exercise (P25.1). Catalog exercises carry a Spanish name; custom ones,
 * and anything cached before P25.1, only have `name`, which is then shown in every language.
 */
export function localizedExerciseName(
  names: { name?: string | null; nameEs?: string | null },
  language: Language
): string | undefined {
  const es = names.nameEs?.trim()
  if (language === 'es' && es) return es
  return names.name ?? undefined
}
