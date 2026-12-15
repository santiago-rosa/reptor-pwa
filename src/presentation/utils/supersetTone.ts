/**
 * Superset colors (P29.3): each superset letter gets its own color, the same everywhere (workout,
 * routine builder, history, reorder list, import). The letter label stays, so color is never the
 * only cue. Picked to stay clear of the app's other meanings: purple (trainer badge, custom
 * exercise, drop set), blue (actions), red (danger), amber (coach cue), sky (your last note),
 * emerald (done / paid). Class names are written out in full so Tailwind keeps them.
 */
export interface SupersetTone {
  /** Small "A1" badge */
  badge: string
  /** The group's left border and tint */
  group: string
  /** The group's "Superset A" title */
  title: string
  /** Hint text inside the group (the workout's "Up next") */
  hint: string
  /** A row's left border in the reorder list */
  rowBorder: string
  /** The link button between two members */
  link: string
}

export const SUPERSET_TONES: readonly SupersetTone[] = [
  {
    badge: 'border-teal-500/30 bg-teal-500/15 text-teal-300',
    group: 'border-teal-500/70 bg-teal-500/[0.05]',
    title: 'text-teal-300',
    hint: 'text-teal-200',
    rowBorder: 'border-l-teal-500/70',
    link: 'border-teal-500/40 bg-teal-500/15 text-teal-300 hover:bg-teal-500/25',
  },
  {
    badge: 'border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-300',
    group: 'border-fuchsia-500/70 bg-fuchsia-500/[0.05]',
    title: 'text-fuchsia-300',
    hint: 'text-fuchsia-200',
    rowBorder: 'border-l-fuchsia-500/70',
    link: 'border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-300 hover:bg-fuchsia-500/25',
  },
  {
    badge: 'border-orange-500/30 bg-orange-500/15 text-orange-300',
    group: 'border-orange-500/70 bg-orange-500/[0.05]',
    title: 'text-orange-300',
    hint: 'text-orange-200',
    rowBorder: 'border-l-orange-500/70',
    link: 'border-orange-500/40 bg-orange-500/15 text-orange-300 hover:bg-orange-500/25',
  },
  {
    badge: 'border-lime-500/30 bg-lime-500/15 text-lime-300',
    group: 'border-lime-500/70 bg-lime-500/[0.05]',
    title: 'text-lime-300',
    hint: 'text-lime-200',
    rowBorder: 'border-l-lime-500/70',
    link: 'border-lime-500/40 bg-lime-500/15 text-lime-300 hover:bg-lime-500/25',
  },
  {
    badge: 'border-indigo-400/30 bg-indigo-400/15 text-indigo-300',
    group: 'border-indigo-400/70 bg-indigo-400/[0.05]',
    title: 'text-indigo-300',
    hint: 'text-indigo-200',
    rowBorder: 'border-l-indigo-400/70',
    link: 'border-indigo-400/40 bg-indigo-400/15 text-indigo-300 hover:bg-indigo-400/25',
  },
]

/** A → 0, B → 1, … Z → 25, AA → 26… The set number of a label is ignored ("B2" → 1). */
export function supersetIndex(labelOrLetter: string): number {
  const letters = labelOrLetter.replace(/[^A-Z]/gi, '').toUpperCase()
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return Math.max(0, n - 1)
}

/** The color of a superset, by its letter or a member's label ("A", "A2"); it cycles after 5 */
export function supersetTone(labelOrLetter: string): SupersetTone & { index: number } {
  const index = supersetIndex(labelOrLetter) % SUPERSET_TONES.length
  return { ...SUPERSET_TONES[index]!, index }
}
