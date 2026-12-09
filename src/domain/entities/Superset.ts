/**
 * Supersets (P24.2): exercises in a routine or workout done alternately.
 * Stored as `supersetGroup` on each exercise: null = standalone. Exercises next to each other
 * (by orderIndex) that share a value form one superset (ADR 32).
 */
export interface Groupable {
  orderIndex: number
  supersetGroup?: number | null
}

/** Highest group number the database accepts */
export const SUPERSET_GROUP_MAX = 100

/**
 * The canonical grouping: walking the exercises in order, each run of 2+ adjacent exercises with
 * the same non-null group becomes one superset, numbered 1, 2, 3… in order. A lone exercise
 * (a run of one) is standalone. A value that reappears after a gap starts a new superset.
 * Returns the items in their original array order, with `supersetGroup` rewritten.
 */
export function normalizeSupersetGroups<T extends Groupable>(items: readonly T[]): T[] {
  const ordered = items.map((item, index) => ({ item, index })).sort((a, b) => a.item.orderIndex - b.item.orderIndex || a.index - b.index)
  const groups = new Array<number | null>(items.length).fill(null)
  let next = 1
  let i = 0
  while (i < ordered.length) {
    const value = ordered[i]!.item.supersetGroup ?? null
    let j = i + 1
    while (value !== null && j < ordered.length && (ordered[j]!.item.supersetGroup ?? null) === value) j++
    if (value !== null && j - i >= 2 && next <= SUPERSET_GROUP_MAX) {
      for (let k = i; k < j; k++) groups[ordered[k]!.index] = next
      next++
    }
    i = j
  }
  return items.map((item, index) => ({ ...item, supersetGroup: groups[index] }))
}
