/**
 * Flexible name search (P21.5): every typed word must appear in the same name, in any order,
 * ignoring case, accents and punctuation ("press bench incline" finds "Incline Bench Press",
 * "elevacion" finds "Elevación", "pullup" doesn't but "pull up" finds "Pull-Up").
 * Results are ranked, best first; ties keep their original order.
 */

/** Lowercase, strip accents (á → a, ñ → n) and turn punctuation into single spaces. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Match quality, lower is better. */
export const MatchRank = {
  Exact: 0,
  Prefix: 1,
  Phrase: 2,
  WordStarts: 3,
  Anywhere: 4,
} as const
export type MatchRank = (typeof MatchRank)[keyof typeof MatchRank]

/** How well one name matches an already-normalized query, or null when it doesn't. */
export function rankName(name: string, normalizedQuery: string): MatchRank | null {
  const target = normalizeSearchText(name)
  if (!normalizedQuery || !target) return null
  if (target === normalizedQuery) return MatchRank.Exact
  if (target.startsWith(normalizedQuery)) return MatchRank.Prefix

  const padded = ` ${target}`
  if (padded.includes(` ${normalizedQuery}`)) return MatchRank.Phrase

  const words = normalizedQuery.split(' ')
  if (words.every((w) => padded.includes(` ${w}`))) return MatchRank.WordStarts
  if (words.every((w) => target.includes(w))) return MatchRank.Anywhere
  return null
}

/**
 * Filters and ranks items by their names (e.g. EN and ES). An item ranks by its best name.
 * An empty query returns the items unchanged.
 */
export function searchByName<T>(
  items: readonly T[],
  query: string,
  namesOf: (item: T) => ReadonlyArray<string | null | undefined>
): T[] {
  const q = normalizeSearchText(query)
  if (!q) return [...items]

  const ranked: { item: T; rank: MatchRank; index: number }[] = []
  items.forEach((item, index) => {
    let best: MatchRank | null = null
    for (const name of namesOf(item)) {
      if (!name) continue
      const rank = rankName(name, q)
      if (rank !== null && (best === null || rank < best)) best = rank
    }
    if (best !== null) ranked.push({ item, rank: best, index })
  })

  return ranked.sort((a, b) => a.rank - b.rank || a.index - b.index).map((r) => r.item)
}
