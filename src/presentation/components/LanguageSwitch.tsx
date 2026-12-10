import { useLanguageStore } from '../i18n/languageStore'
import { useLanguage, useT } from '../i18n/useT'
import { LANGUAGES, LANGUAGE_NAMES } from '../i18n/languages'

/** English / Español segmented switch in the profile menu (P25.1). Each option is written in its own language. */
export function LanguageSwitch() {
  const t = useT()
  const language = useLanguage()
  const setLanguage = useLanguageStore((s) => s.setLanguage)

  return (
    <div className="flex items-center justify-between gap-3">
      <span id="language-switch-label" className="text-sm font-medium text-gray-300">
        {t.profileMenu.language}
      </span>
      <div
        role="radiogroup"
        aria-labelledby="language-switch-label"
        className="flex rounded-lg border border-gray-800 bg-gray-950/60 p-0.5"
      >
        {LANGUAGES.map((option) => {
          const selected = option === language
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              lang={option}
              onClick={() => setLanguage(option)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                selected ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              {LANGUAGE_NAMES[option]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
