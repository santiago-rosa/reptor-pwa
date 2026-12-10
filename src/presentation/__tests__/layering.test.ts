import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Layering rule: full-screen overlays (modals and bottom sheets, `fixed inset-0`) sit at z-50 or
 * above, and the fixed bottom nav bars sit below them at z-40. When both were z-50 the nav, drawn
 * later, covered the bottom of every sheet on phones, hiding e.g. the import's Save button.
 */
const ROOT = join(__dirname, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path)
    return path.endsWith('.tsx') ? [path] : []
  })
}

const zOf = (cls: string): number => {
  const m = cls.match(/\bz-(?:\[(\d+)\]|(\d+))/)
  return m ? Number(m[1] ?? m[2]) : 0
}

describe('layering', () => {
  const files = sourceFiles(ROOT).map((path) => ({ path, text: readFileSync(path, 'utf8') }))

  it('keeps both bottom nav bars below the modal layer', () => {
    const navClasses = files.flatMap(({ text }) =>
      [...text.matchAll(/className="([^"]*fixed bottom-0 left-0 right-0[^"]*)"/g)].map((m) => m[1]!).filter((c) => /\bh-16\b/.test(c))
    )
    expect(navClasses).toHaveLength(2) // BottomNav and TrainerLayout's mobile nav
    for (const cls of navClasses) expect(zOf(cls)).toBe(40)
  })

  it('puts every full-screen overlay at z-50 or above', () => {
    const overlays = files.flatMap(({ path, text }) =>
      [...text.matchAll(/"([^"]*\bfixed inset-0\b[^"]*)"/g)]
        .map((m) => m[1]!)
        // The click-catcher inside a dialog has no z-index of its own: it shares its parent's layer
        .filter((c) => /\bz-/.test(c))
        .map((cls) => ({ path: path.replace(ROOT, ''), z: zOf(cls) }))
    )
    expect(overlays.length).toBeGreaterThan(10)
    expect(overlays.filter((o) => o.z < 50)).toEqual([])
  })
})
