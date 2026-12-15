import type { ReactNode } from 'react'
import { useT } from '../i18n/useT'
import { supersetTone } from '../utils/supersetTone'

/** "A1"-style label on an exercise that's part of a superset (P24.2), in its superset's color (P29.3) */
export function SupersetBadge({ label }: { label: string }) {
  const tone = supersetTone(label)
  return (
    <span
      data-testid="superset-badge"
      data-tone={tone.index}
      className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${tone.badge}`}
    >
      {label}
    </span>
  )
}

interface SupersetGroupProps {
  letter: string
  /** Extra line under the title, e.g. the workout's "Up next" hint */
  hint?: ReactNode
  children: ReactNode
}

/** The bracket around a superset's exercises: builder, workout and history share it (P24.2) */
export function SupersetGroup({ letter, hint, children }: SupersetGroupProps) {
  const t = useT()
  const tone = supersetTone(letter)
  return (
    <section aria-label={t.superset.label(letter)} data-tone={tone.index} className={`rounded-2xl border-l-2 py-2 pl-2.5 pr-0.5 ${tone.group}`}>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 px-1">
        <span className={`text-[11px] font-bold uppercase tracking-wider ${tone.title}`}>{t.superset.label(letter)}</span>
        <span className="text-[11px] text-gray-500">{t.superset.alternate}</span>
      </div>
      {hint}
      <div className="space-y-1">{children}</div>
    </section>
  )
}

interface SupersetLinkButtonProps {
  linked: boolean
  /** The superset the two exercises share when linked, for its color (P29.3) */
  letter?: string
  upperName: string
  lowerName: string
  onToggle: () => void
}

/** Sits between two adjacent exercises: links them into a superset, or splits it there (P24.2) */
export function SupersetLinkButton({ linked, letter, upperName, lowerName, onToggle }: SupersetLinkButtonProps) {
  const t = useT()
  const tone = supersetTone(letter ?? 'A')
  return (
    <div className="flex justify-center">
      <button
        type="button"
        aria-pressed={linked}
        aria-label={linked ? t.superset.unlinkLabel(upperName, lowerName) : t.superset.linkLabel(upperName, lowerName)}
        onClick={onToggle}
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
          linked
            ? tone.link
            : 'border-gray-800 bg-gray-900 text-gray-500 hover:border-gray-600 hover:text-gray-300'
        }`}
      >
        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
        {linked ? t.superset.unlink : t.superset.link}
      </button>
    </div>
  )
}
