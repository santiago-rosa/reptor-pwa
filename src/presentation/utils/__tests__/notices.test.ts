import { describe, it, expect } from 'vitest'
import { selectNotice, isHomePath, type NoticeInputs } from '../notices'

const base: NoticeInputs = { pathname: '/routines', updateReady: false, installDue: false }

describe('selectNotice (P40.1)', () => {
  it('shows nothing when no notice is due', () => {
    expect(selectNotice(base)).toBeNull()
  })

  it('shows the install hint when it is due on a home page', () => {
    expect(selectNotice({ ...base, installDue: true })).toBe('install')
  })

  it('lets a waiting update win over the install hint', () => {
    expect(selectNotice({ ...base, installDue: true, updateReady: true })).toBe('update')
  })

  it('offers the update on any page', () => {
    for (const pathname of ['/routines', '/history/abc', '/trainer/clients/c-1', '/admin/gyms']) {
      expect(selectNotice({ ...base, pathname, updateReady: true })).toBe('update')
    }
  })

  it('keeps the install hint to home pages (P40.2)', () => {
    for (const pathname of ['/history', '/routines/new', '/profile', '/trainer/templates', '/gyms/g-1/members', '/admin/org-chart']) {
      expect(selectNotice({ ...base, pathname, installDue: true })).toBeNull()
    }
  })
})

describe('isHomePath (P40.2)', () => {
  it("knows each mode's home page", () => {
    expect(isHomePath('/routines')).toBe(true)
    expect(isHomePath('/trainer/clients')).toBe(true)
    expect(isHomePath('/gyms/0b7e-42/overview')).toBe(true)
    expect(isHomePath('/admin')).toBe(true)
    expect(isHomePath('/routines/')).toBe(true)
  })

  it('leaves out workouts, forms and detail pages', () => {
    expect(isHomePath('/session')).toBe(false)
    expect(isHomePath('/routines/r-1/edit')).toBe(false)
    expect(isHomePath('/trainer/clients/c-1')).toBe(false)
    expect(isHomePath('/gyms/g-1/overview/extra')).toBe(false)
    expect(isHomePath('/admin/coaches/c-1')).toBe(false)
    expect(isHomePath('/')).toBe(false)
  })
})
