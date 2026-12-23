import { describe, it, expect } from 'vitest'
import { selectNotice, type NoticeInputs } from '../notices'

const base: NoticeInputs = { shell: 'athlete', updateReady: false, installDue: false }

describe('selectNotice (P40.1)', () => {
  it('shows nothing when no notice is due', () => {
    expect(selectNotice(base)).toBeNull()
  })

  it('shows the install hint when it is due in the athlete app', () => {
    expect(selectNotice({ ...base, installDue: true })).toBe('install')
  })

  it('lets a waiting update win over the install hint', () => {
    expect(selectNotice({ ...base, installDue: true, updateReady: true })).toBe('update')
  })

  it('offers the update in every shell', () => {
    for (const shell of ['athlete', 'workspace', 'admin'] as const) {
      expect(selectNotice({ ...base, shell, updateReady: true })).toBe('update')
    }
  })

  it('keeps the install hint to the athlete app for now', () => {
    expect(selectNotice({ ...base, shell: 'workspace', installDue: true })).toBeNull()
    expect(selectNotice({ ...base, shell: 'admin', installDue: true })).toBeNull()
  })
})
