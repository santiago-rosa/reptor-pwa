export interface RpeOption {
  value: number
  label: string
  description: string
  /** Tailwind text/background/border classes for this effort level. */
  badgeColor: string
}

/** RPE choices offered by the picker, hardest first. */
export const RPE_OPTIONS: RpeOption[] = [
  {
    value: 10,
    label: '10',
    description: 'Max effort / 0 RIR — Could not do another rep',
    badgeColor: 'text-red-400 bg-red-500/15 border-red-500/30',
  },
  {
    value: 9.5,
    label: '9.5',
    description: 'Near max / 0–1 RIR — Maybe 1 more rep with lighter weight',
    badgeColor: 'text-red-300 bg-red-500/10 border-red-500/20',
  },
  {
    value: 9,
    label: '9',
    description: 'Very hard / 1 RIR — 1 rep left in the tank',
    badgeColor: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
  },
  {
    value: 8.5,
    label: '8.5',
    description: 'Hard / 1–2 RIR — Definitely 1, maybe 2 reps left',
    badgeColor: 'text-orange-300 bg-orange-500/10 border-orange-500/20',
  },
  {
    value: 8,
    label: '8',
    description: 'Challenging / 2 RIR — 2 reps left in the tank',
    badgeColor: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
  },
  {
    value: 7.5,
    label: '7.5',
    description: 'Moderate-hard / 2–3 RIR — Bar speed still snappy',
    badgeColor: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/20',
  },
  {
    value: 7,
    label: '7',
    description: 'Moderate / 3 RIR — 3 reps left in the tank',
    badgeColor: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
  },
  {
    value: 6,
    label: '6',
    description: 'Light-moderate / 4+ RIR — Warm-up or speed work',
    badgeColor: 'text-blue-400 bg-blue-500/15 border-blue-500/30',
  },
]

/**
 * The picker's color classes for an RPE value. Values the picker doesn't offer
 * (e.g. 6.5 or 5 from an import) take the color of the nearest option at or
 * below them; anything under 6 uses the lightest color.
 */
export function rpeBadgeColor(rpe: number): string {
  const option = RPE_OPTIONS.find((o) => o.value <= rpe) ?? RPE_OPTIONS.at(-1)
  return option?.badgeColor ?? ''
}
