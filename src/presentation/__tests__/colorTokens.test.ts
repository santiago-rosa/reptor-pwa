import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Color token rule (P32.1): neutral colors come from the semantic tokens in tailwind.config.js
 * (`bg-surface`, `border-line`, `text-muted`…), never from raw Tailwind neutral palettes. The
 * tokens follow the theme; a raw `bg-gray-900` would stay dark in light mode.
 * White text stays allowed for text on a solid accent (`bg-blue-600 text-white`).
 */
const SRC = join(__dirname, '..', '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path)
    return /\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

const RAW_NEUTRAL =
  /(?<![\w-])(?:[a-z-]+:)*(?:bg|text|border(?:-[trblxy])?|divide|placeholder|ring(?:-offset)?|outline|fill|stroke|from|via|to|shadow|accent|caret|decoration)-(?:gray|slate|zinc|neutral|stone)-\d{2,3}\b/g

// Pale amber text only reads on dark: on a light amber wash it vanishes (coach notes, P32.2)
const PALE_AMBER = /(?<![\w-])(?:[a-z-]+:)*(?:text-amber-(?:50|100|200|300|400)|bg-amber-950)(?![\w-])/g

describe('color tokens', () => {
  const files = sourceFiles(SRC).map((path) => ({ path: path.replace(SRC, 'src'), text: readFileSync(path, 'utf8') }))

  it('scans the whole app', () => {
    expect(files.length).toBeGreaterThan(100)
  })

  it('uses no raw neutral palette classes (use the semantic tokens)', () => {
    const offenders = files.flatMap(({ path, text }) =>
      text.split('\n').flatMap((line, i) => [...line.matchAll(RAW_NEUTRAL)].map((m) => `${path}:${i + 1} ${m[0]}`))
    )
    expect(offenders).toEqual([])
  })

  it('uses the warning tokens instead of pale amber text', () => {
    const offenders = files.flatMap(({ path, text }) =>
      text.split('\n').flatMap((line, i) => [...line.matchAll(PALE_AMBER)].map((m) => `${path}:${i + 1} ${m[0]}`))
    )
    expect(offenders).toEqual([])
    expect('text-amber-300/90 hover:text-amber-200 bg-amber-950'.match(PALE_AMBER)).toHaveLength(3)
    expect('text-warning bg-amber-500/10 text-amber-700'.match(PALE_AMBER)).toBeNull()
  })

  it('also catches variants and opacity modifiers', () => {
    const hits = (s: string) => s.match(RAW_NEUTRAL) ?? []
    expect(hits('hover:bg-gray-800 bg-slate-900/60 divide-zinc-700 placeholder:text-gray-600')).toHaveLength(4)
    expect(hits('bg-surface text-muted border-line text-white bg-blue-600')).toEqual([])
  })
})
