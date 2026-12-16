import { useEffect } from 'react'
import { useDisplayPrefsStore } from '../stores/displayPrefsStore'
import { applyTheme, resolveTheme, SYSTEM_DARK_QUERY } from '../utils/theme'

/**
 * Keeps <html data-theme> and the status bar color in step with the theme choice (P32.2). With
 * "System" it follows the phone live, e.g. when it switches to dark at sunset.
 */
export function useTheme() {
  const choice = useDisplayPrefsStore((s) => s.theme)
  useEffect(() => {
    const query = typeof window.matchMedia === 'function' ? window.matchMedia(SYSTEM_DARK_QUERY) : null
    const apply = () => applyTheme(resolveTheme(choice, query?.matches ?? true))
    apply()
    if (choice !== 'system' || !query) return
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [choice])
}
