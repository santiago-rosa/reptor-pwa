import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyTheme, isThemeChoice, resolveTheme, THEME_CHOICES, THEME_COLORS, DEFAULT_THEME_CHOICE } from '../theme'
import { DISPLAY_PREFS_KEY } from '../../stores/displayPrefsStore'

const ROOT = join(__dirname, '..', '..', '..', '..')
const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8')
const css = readFileSync(join(ROOT, 'src', 'index.css'), 'utf8')

describe('theme (P32.2)', () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta name="theme-color" content="#030712" />'
    delete document.documentElement.dataset.theme
  })

  it('keeps dark as the default until light mode has had its visual QA', () => {
    expect(DEFAULT_THEME_CHOICE).toBe('dark')
  })

  it('resolves a choice, following the system only for "system"', () => {
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('recognizes only the known choices', () => {
    for (const c of THEME_CHOICES) expect(isThemeChoice(c)).toBe(true)
    for (const c of ['auto', '', null, 1, undefined]) expect(isThemeChoice(c)).toBe(false)
  })

  it('sets <html data-theme> and the status bar color', () => {
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(THEME_COLORS.light)
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(THEME_COLORS.dark)
  })

  it('uses each theme canvas color for the status bar', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')
    const canvasIn = (block: string) => block.match(/--color-canvas:\s*([\d ]+);/)![1]!.trim()
    const darkBlock = css.slice(css.indexOf(':root {'))
    const lightBlock = css.slice(css.indexOf(":root[data-theme='light'] {"))
    expect(canvasIn(darkBlock)).toBe(rgb(THEME_COLORS.dark))
    expect(canvasIn(lightBlock)).toBe(rgb(THEME_COLORS.light))
  })

  it('defines a light value for every token', () => {
    const names = (block: string) => [...block.slice(0, block.indexOf('}')).matchAll(/--color-([\w-]+):/g)].map((m) => m[1]).sort()
    const dark = names(css.slice(css.indexOf(':root {')))
    expect(dark.length).toBeGreaterThan(10)
    expect(names(css.slice(css.indexOf(":root[data-theme='light'] {")))).toEqual(dark)
  })
})

describe('theme boot script in index.html', () => {
  const script = indexHtml.match(/<script id="theme-boot">([\s\S]*?)<\/script>/)![1]!

  function boot(stored: string | null, systemDark: boolean) {
    document.head.innerHTML = '<meta name="theme-color" content="#030712" />'
    delete document.documentElement.dataset.theme
    localStorage.clear()
    if (stored !== null) localStorage.setItem(DISPLAY_PREFS_KEY, stored)
    const matchMedia = (q: string) => ({ matches: q === '(prefers-color-scheme: dark)' && systemDark })
    new Function('matchMedia', script)(matchMedia)
    return {
      theme: document.documentElement.dataset.theme,
      color: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    }
  }

  it('reads the same storage key as the store', () => {
    expect(script).toContain(`'${DISPLAY_PREFS_KEY}'`)
  })

  it('resolves every stored choice the same way as the app', () => {
    const cases: [string | null, unknown][] = [
      [null, undefined],
      ['not json', undefined],
      [JSON.stringify({ state: { workoutTextSize: 'large' }, version: 1 }), undefined],
      [JSON.stringify({ state: { theme: 'bogus' }, version: 1 }), 'bogus'],
      ...THEME_CHOICES.map((c): [string, unknown] => [JSON.stringify({ state: { theme: c }, version: 1 }), c]),
    ]
    for (const systemDark of [true, false]) {
      for (const [stored, choice] of cases) {
        const expected = resolveTheme(isThemeChoice(choice) ? choice : DEFAULT_THEME_CHOICE, systemDark)
        expect(boot(stored, systemDark), `${stored} / system dark: ${systemDark}`).toEqual({
          theme: expected,
          color: THEME_COLORS[expected],
        })
      }
    }
  })
})
