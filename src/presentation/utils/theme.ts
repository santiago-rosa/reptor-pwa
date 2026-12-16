/**
 * Color theme (P32.2). The choice lives in displayPrefsStore (per device). The resolved theme is
 * the `data-theme` attribute on <html>, which switches the CSS-variable tokens in src/index.css.
 * index.html runs the same resolution inline before first paint, so there's no dark flash;
 * themeBootScript.test.ts keeps the two in step.
 */
export type ThemeChoice = 'dark' | 'light' | 'system'
export type Theme = 'dark' | 'light'

export const THEME_CHOICES: readonly ThemeChoice[] = ['dark', 'light', 'system']

/** Dark stays the default until light mode has had its visual QA (P32.3). */
export const DEFAULT_THEME_CHOICE: ThemeChoice = 'dark'

/** Browser and status bar color per theme: the `canvas` token of each theme. */
export const THEME_COLORS: Record<Theme, string> = { dark: '#030712', light: '#f3f4f6' }

export const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)'

export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  typeof value === 'string' && (THEME_CHOICES as readonly string[]).includes(value)

export function resolveTheme(choice: ThemeChoice, systemPrefersDark: boolean): Theme {
  if (choice === 'system') return systemPrefersDark ? 'dark' : 'light'
  return choice
}

export function applyTheme(theme: Theme, doc: Document = document): void {
  doc.documentElement.dataset.theme = theme
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}
