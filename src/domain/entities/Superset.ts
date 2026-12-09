/**
 * Supersets (P24.2): exercises in a routine or workout done alternately.
 * Stored as `supersetGroup` on each exercise: null = standalone. Exercises next to each other
 * (by orderIndex) that share a value form one superset (ADR 32).
 */
export interface Groupable {
  orderIndex: number
  supersetGroup?: number | null
}

type Grouped = { supersetGroup?: number | null }

/** Highest group number the database accepts */
export const SUPERSET_GROUP_MAX = 100

/** Canonical groups for values listed in exercise order: runs of 2+ numbered 1..n, the rest null */
function canonicalGroups(values: readonly (number | null)[]): (number | null)[] {
  const out = new Array<number | null>(values.length).fill(null)
  let next = 1
  let i = 0
  while (i < values.length) {
    const value = values[i] ?? null
    let j = i + 1
    while (value !== null && j < values.length && (values[j] ?? null) === value) j++
    if (value !== null && j - i >= 2 && next <= SUPERSET_GROUP_MAX) {
      for (let k = i; k < j; k++) out[k] = next
      next++
    }
    i = j
  }
  return out
}

/**
 * The canonical grouping: walking the exercises in order, each run of 2+ adjacent exercises with
 * the same non-null group becomes one superset, numbered 1, 2, 3… in order. A lone exercise
 * (a run of one) is standalone. A value that reappears after a gap starts a new superset.
 * Returns the items in their original array order, with `supersetGroup` rewritten.
 */
export function normalizeSupersetGroups<T extends Groupable>(items: readonly T[]): T[] {
  const ordered = items.map((item, index) => ({ item, index })).sort((a, b) => a.item.orderIndex - b.item.orderIndex || a.index - b.index)
  const canonical = canonicalGroups(ordered.map((o) => o.item.supersetGroup ?? null))
  const groups = new Array<number | null>(items.length).fill(null)
  ordered.forEach((o, k) => (groups[o.index] = canonical[k]!))
  return items.map((item, index) => ({ ...item, supersetGroup: groups[index] }))
}

/** Whether the exercise at `index` (array order) is in the same superset as the next one */
export function isLinkedToNext(items: readonly Grouped[], index: number): boolean {
  const a = items[index]?.supersetGroup ?? null
  const b = items[index + 1]?.supersetGroup ?? null
  return a !== null && a === b
}

/**
 * "Link with next" (agreed 2026-12-09), for lists in exercise order: joins the exercise at
 * `index` and the next one into one superset (merging their groups), or, if they're already
 * linked, splits the superset between them. The result is canonical (see normalizeSupersetGroups).
 */
export function toggleLinkWithNext<T extends Grouped>(items: readonly T[], index: number): T[] {
  if (index < 0 || index >= items.length - 1) return items.slice()
  const values = canonicalGroups(items.map((i) => i.supersetGroup ?? null))
  const fresh = Math.max(0, ...values.map((v) => v ?? 0)) + 1
  const a = values[index]!
  const b = values[index + 1]!
  if (a !== null && a === b) {
    // Unlink: everything after `index` in this superset moves to a new group
    for (let k = index + 1; k < values.length && values[k] === a; k++) values[k] = fresh
  } else {
    const target = a ?? b ?? fresh
    values[index] = target
    for (let k = index + 1; k < values.length && (k === index + 1 || (b !== null && values[k] === b)); k++) values[k] = target
  }
  const canonical = canonicalGroups(values)
  return items.map((item, k) => ({ ...item, supersetGroup: canonical[k]! }))
}

export type SupersetSegment =
  | { kind: 'single'; index: number }
  | { kind: 'superset'; letter: string; indices: number[] }

/**
 * Splits a list (in exercise order) into standalone exercises and supersets, lettered A, B, C…
 * in order. Members are labelled `${letter}${position}` (A1, A2…). Works on unnormalized input.
 */
export function supersetSegments(items: readonly Grouped[]): SupersetSegment[] {
  const values = canonicalGroups(items.map((i) => i.supersetGroup ?? null))
  const segments: SupersetSegment[] = []
  let letters = 0
  let i = 0
  while (i < values.length) {
    const value = values[i]!
    if (value === null) {
      segments.push({ kind: 'single', index: i })
      i++
      continue
    }
    const indices: number[] = []
    while (i < values.length && values[i] === value) indices.push(i++)
    segments.push({ kind: 'superset', letter: supersetLetter(letters++), indices })
  }
  return segments
}

/** A, B, … Z, then AA, AB… (a routine with 27 supersets is unlikely, but it shouldn't break) */
function supersetLetter(n: number): string {
  let s = ''
  let k = n
  do {
    s = String.fromCharCode(65 + (k % 26)) + s
    k = Math.floor(k / 26) - 1
  } while (k >= 0)
  return s
}

/**
 * Where to go next in a superset: round by round (every exercise's set 1, then every set 2…),
 * the first set not logged yet. `position` indexes `exercises`. Null when every set is logged.
 */
export function nextSupersetSet(
  exercises: readonly { sets: readonly { setNumber: number; isCompleted: boolean }[] }[]
): { position: number; setNumber: number } | null {
  const rounds = Math.max(0, ...exercises.map((e) => e.sets.length))
  for (let r = 0; r < rounds; r++) {
    for (let p = 0; p < exercises.length; p++) {
      const set = exercises[p]!.sets[r]
      if (set && !set.isCompleted) return { position: p, setNumber: set.setNumber }
    }
  }
  return null
}

/** Each exercise's superset label ("A1", "A2", "B1"…) in list order, or null when standalone */
export function supersetLabels(items: readonly Grouped[]): (string | null)[] {
  const labels = new Array<string | null>(items.length).fill(null)
  for (const segment of supersetSegments(items)) {
    if (segment.kind === 'superset') segment.indices.forEach((index, p) => (labels[index] = `${segment.letter}${p + 1}`))
  }
  return labels
}

/**
 * Moves the exercise at `from` to `to` (array order, P24.2c) and settles its superset:
 * - dropped between two members of the same superset, it joins that superset;
 * - moved within its own superset (e.g. swapping A1 and A2), it stays in it;
 * - anywhere else it becomes standalone (re-link it with the button).
 * The superset it left keeps its other members, or dissolves when only one remains.
 */
export function moveWithSupersets<T extends Grouped>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items.slice()
  const values = canonicalGroups(items.map((i) => i.supersetGroup ?? null))
  const own = values[from]!
  const order = items.map((_, i) => i)
  order.splice(to, 0, order.splice(from, 1)[0]!)
  const moved: (number | null)[] = order.map((i) => values[i]!)
  const before = to > 0 ? moved[to - 1]! : null
  const after = to < moved.length - 1 ? moved[to + 1]! : null
  moved[to] =
    before !== null && before === after
      ? before
      : own !== null && (before === own || after === own)
        ? own
        : null
  const canonical = canonicalGroups(moved)
  return order.map((i, k) => ({ ...items[i]!, supersetGroup: canonical[k]! }))
}
