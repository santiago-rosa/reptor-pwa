import { useDisplayPrefsStore } from '../stores/displayPrefsStore'
import { useT } from '../i18n/useT'
import { THEME_CHOICES } from '../utils/theme'

/** Dark / Light / System segmented switch on the Profile page (P32.2). Saved on this device. */
export function ThemeSwitch() {
  const t = useT()
  const theme = useDisplayPrefsStore((s) => s.theme)
  const setTheme = useDisplayPrefsStore((s) => s.setTheme)

  return (
    <div className="flex items-center justify-between gap-3">
      <span id="theme-switch-label" className="text-sm font-medium text-tertiary">
        {t.profileMenu.theme}
      </span>
      <div role="radiogroup" aria-labelledby="theme-switch-label" className="flex rounded-lg border border-line bg-canvas/60 p-0.5">
        {THEME_CHOICES.map((option) => {
          const selected = option === theme
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(option)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                selected ? 'bg-blue-600 text-white' : 'text-muted hover:text-fg'
              }`}
            >
              {t.profileMenu.themes[option]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
