import type { SetType } from '@/domain/entities/WorkoutSession'

export interface SetTypeOption {
  value: SetType
  label: string
  /** Shown in place of the set number (empty for normal sets) */
  short: string
  description: string
  /** Tailwind text/background/border classes */
  badgeColor: string
}

/** Set type choices in picker order (P24.1). */
export const SET_TYPE_OPTIONS: readonly SetTypeOption[] = [
  {
    value: 'normal',
    label: 'Normal',
    short: '',
    description: 'A regular working set',
    badgeColor: 'text-gray-300 bg-gray-800 border-gray-700',
  },
  {
    value: 'warmup',
    label: 'Warm-up',
    short: 'W',
    description: "Lighter prep set: doesn't count toward volume or progress",
    badgeColor: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
  },
  {
    value: 'failure',
    label: 'Failure',
    short: 'F',
    description: 'Taken to failure: no more reps possible',
    badgeColor: 'text-red-300 bg-red-500/15 border-red-500/30',
  },
  {
    value: 'drop',
    label: 'Drop set',
    short: 'D',
    description: 'Weight dropped right after the previous set, no rest',
    badgeColor: 'text-purple-300 bg-purple-500/15 border-purple-500/30',
  },
]

export function setTypeOption(type: SetType): SetTypeOption {
  return SET_TYPE_OPTIONS.find((o) => o.value === type) ?? SET_TYPE_OPTIONS[0]!
}
