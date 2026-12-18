import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

/**
 * P25.2 guard: user-facing text in the presentation layer comes from the i18n dictionaries, so the
 * app reads fully in Spanish. Scans every component, page and layout for English left in JSX
 * text, in text attributes and in sentence-like string literals. Brand names and units are allowed.
 * A heuristic, not a parser: if it flags code that isn't text, end that line with `// i18n-ignore`.
 */
const ROOT = join(__dirname, '..')
const SCANNED_DIRS = ['components', 'pages', 'layouts']
/** Text that is the same in every language */
const ALLOWED = new Set(['Reptor', 'Aa', 'kg', 's', '0 kg', '0 s', '0'])

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : tsxFiles(path)
    return path.endsWith('.tsx') ? [path] : []
  })
}

/** Removes comments, class names, SVG data and `{...}` expressions (innermost first) */
function stripCode(line: string): string {
  let s = line
    .replace(/\{\/\*.*?\*\/\}/g, '')
    .replace(/\/\/.*$/, '')
    .replace(/className=(\{`[^`]*`\}|"[^"]*"|\{[^{}]*\})/g, '')
    .replace(/\b(d|viewBox|stroke\w*|fill\w*|clipRule|xmlns|accept|type|src|href|to|id|htmlFor|role|key|rel|target|autoComplete|inputMode|data-testid)="[^"]*"/g, '')
  let previous: string | null = null
  while (previous !== s) {
    previous = s
    s = s.replace(/\{[^{}]*\}/g, '')
  }
  return s.replace(/&\w+;/g, '')
}

const hasWords = (text: string) => /[A-Za-z]{2,}/.test(text) && !ALLOWED.has(text.trim())

function findViolations(source: string): string[] {
  const found: string[] = []
  const lines = source.split('\n')
  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (/^(import|export type|export interface|\*|\/\*|\/\/)/.test(trimmed) || trimmed.endsWith('// i18n-ignore')) return
    const where = `${index + 1}: ${trimmed}`

    // Text attributes written as plain strings
    for (const m of line.matchAll(/\b(aria-label|placeholder|title|alt|label)="([^"]*)"/g)) {
      if (hasWords(m[2]!)) found.push(where)
    }
    const code = stripCode(line)
    // Text between tags on one line: <p>Some text</p>
    for (const m of code.matchAll(/(?<![=-])>([^<>]*)</g)) {
      if (hasWords(m[1]!) && !/=>|\)\s*$/.test(m[1]!)) found.push(where)
    }
    // A line of text inside an element: the previous line ends a tag, this one is just words
    const previous = lines[index - 1]?.trim() ?? ''
    if (previous.endsWith('>') && !previous.endsWith('=>') && /^[A-Z¿¡"+←•·][^=;(){}<>]*$/.test(code.trim()) && hasWords(code)) {
      found.push(where)
    }
    // Words after an expression on such a line: "{done} / {total} completed" (missed until 2026-12-18)
    if (previous.endsWith('>') && !previous.endsWith('=>') && /^\{/.test(trimmed) && /^[^=;(){}<>:?'"`]*$/.test(code.trim()) && hasWords(code)) {
      found.push(where)
    }
    // Lowercase words picked by a ternary: n === 1 ? 'routine' : 'routines' (missed until 2026-12-18)
    // (JSX children only, lines starting with "{", so code like d === 'asc' ? 'desc' : 'asc' isn't text)
    if (/^\{/.test(trimmed) && /\?\s*(['"`])[a-z]{3,}\1\s*:\s*(['"`])[a-z]{3,}\2/.test(line)) found.push(where)
    // Sentence-like string literals ('Save routine', "You're offline."), outside imports and class names
    const literals = line.replace(/className=(\{`[^`]*`\}|"[^"]*")/g, '')
    for (const m of literals.matchAll(/(['"`])([A-Z][a-z’]+(?: [^'"`]*)?)\1/g)) {
      const text = m[2]!
      if (text.includes(' ') && hasWords(text) && !/\$\{/.test(text)) found.push(where)
    }
  })
  return [...new Set(found)]
}

describe('no hard-coded user-facing text (P25.2)', () => {
  const files = SCANNED_DIRS.flatMap((dir) => tsxFiles(join(ROOT, dir)))

  it('scans the presentation components, pages and layouts', () => {
    expect(files.length).toBeGreaterThan(50)
  })

  it.each(files.map((f) => [relative(ROOT, f), f]))('%s takes its text from the dictionaries', (_name, file) => {
    expect(findViolations(readFileSync(file, 'utf8'))).toEqual([])
  })

  it('flags English left in JSX text, attributes and sentence literals', () => {
    const sample = [
      '<p>Plain text</p>',
      '<input placeholder="Search exercises" />',
      "{saving ? 'Saving routine' : t.common.save}",
      '<h2>',
      '  Section title',
      '</h2>',
      '<span>',
      '  {done} / {total} completed',
      '</span>',
      "{n} {n === 1 ? 'routine' : 'routines'}",
    ].join('\n')
    expect(findViolations(sample)).toHaveLength(6)
    expect(findViolations('<p>{t.common.save}</p>\n<img alt="Reptor" />\n<span>kg</span>')).toEqual([])
  })
})
