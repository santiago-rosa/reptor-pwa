import { describe, it, expect } from 'vitest'
import { trainerBadgeLabel } from '../trainerFormat'

describe('trainerBadgeLabel', () => {
  it('labels items a trainer created in the athlete\'s account', () => {
    expect(trainerBadgeLabel({ userId: 'a', createdBy: 't', createdByName: 'Alex' })).toBe('Coach Alex')
  })

  it('falls back to a generic label when the trainer has no visible name', () => {
    expect(trainerBadgeLabel({ userId: 'a', createdBy: 't', createdByName: null })).toBe('Coach')
  })

  it('shows nothing for self-created or unattributed items', () => {
    expect(trainerBadgeLabel({ userId: 'a', createdBy: 'a', createdByName: 'Me' })).toBeNull()
    expect(trainerBadgeLabel({ userId: 'a', createdBy: null })).toBeNull()
    expect(trainerBadgeLabel({ createdBy: 't', createdByName: 'Alex' })).toBeNull()
  })
})
