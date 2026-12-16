import { describe, it, expect } from 'vitest'
import type { AdminCoach } from '@/domain/entities/AdminCoach'
import {
  coachDisplayName,
  defaultDirection,
  filterCoaches,
  formatLastActivity,
  localDate,
  needsPayment,
  sortCoachClients,
  sortCoaches,
} from '../adminCoaches'

const coach = (id: string, over: Partial<AdminCoach> = {}): AdminCoach => ({
  id,
  email: `${id}@x.test`,
  fullName: null,
  signedUpAt: '2026-11-01T12:00:00Z',
  activeClients: 0,
  pendingInvites: 0,
  lastActivityAt: null,
  isTrainer: true,
  blocked: false,
  ...over,
})

describe('admin coaches utilities (P33.2)', () => {
  const ana = coach('ana', { fullName: 'Ana', activeClients: 3, lastActivityAt: '2026-12-10T10:00:00Z', signedUpAt: '2026-10-01T00:00:00Z' })
  const beto = coach('beto', { fullName: '  ', activeClients: 3, lastActivityAt: null, signedUpAt: '2026-12-01T00:00:00Z' })
  const cruz = coach('cruz', { fullName: 'Cruz', activeClients: 1, pendingInvites: 4, lastActivityAt: '2026-12-11T10:00:00Z' })
  const all = [ana, beto, cruz]

  it('names a coach by full name, or email when the name is blank', () => {
    expect(coachDisplayName(ana)).toBe('Ana')
    expect(coachDisplayName(beto)).toBe('beto@x.test')
  })

  it('filters by name or email, ignoring case and spaces', () => {
    expect(filterCoaches(all, '  CRU ')).toEqual([cruz])
    expect(filterCoaches(all, 'beto@')).toEqual([beto])
    expect(filterCoaches(all, '')).toBe(all)
  })

  it('sorts a copy; no activity always goes last; ties fall back to the name', () => {
    expect(sortCoaches(all, 'lastActivityAt', 'desc').map((c) => c.id)).toEqual(['cruz', 'ana', 'beto'])
    expect(sortCoaches(all, 'lastActivityAt', 'asc').map((c) => c.id)).toEqual(['ana', 'cruz', 'beto'])
    expect(sortCoaches(all, 'activeClients', 'desc').map((c) => c.id)).toEqual(['ana', 'beto', 'cruz'])
    expect(sortCoaches(all, 'pendingInvites', 'desc')[0]).toBe(cruz)
    expect(sortCoaches(all, 'signedUpAt', 'asc').map((c) => c.id)).toEqual(['ana', 'cruz', 'beto'])
    expect(sortCoaches(all, 'name', 'asc').map((c) => c.id)).toEqual(['ana', 'beto', 'cruz'])
    expect(all.map((c) => c.id)).toEqual(['ana', 'beto', 'cruz'])
  })

  it('names read A to Z first, numbers and dates biggest first', () => {
    expect(defaultDirection('name')).toBe('asc')
    expect(defaultDirection('activeClients')).toBe('desc')
  })

  it('formats last activity in both languages', () => {
    const now = new Date('2026-12-12T15:00:00')
    expect(formatLastActivity(null, now)).toBe('No activity yet')
    expect(formatLastActivity(null, now, 'es')).toBe('Sin actividad todavía')
    expect(formatLastActivity('2026-12-11T15:00:00', now)).toBe('Yesterday')
    expect(formatLastActivity('2026-12-09T15:00:00', now, 'es')).toBe('Hace 3 días')
  })

  it('orders a coach\'s clients by last workout, those who never trained last by name (P33.3)', () => {
    const client = (id: string, fullName: string | null, lastWorkoutAt: string | null) =>
      ({ id, email: `${id}@x.test`, fullName, linkedSince: '2026-11-01T00:00:00Z', workoutsLast30Days: 0, lastWorkoutAt })
    const list = [client('z', 'Zoe', null), client('old', 'Old', '2026-12-01T00:00:00Z'), client('a', null, null), client('new', 'New', '2026-12-10T00:00:00Z')]
    expect(sortCoachClients(list).map((c) => c.id)).toEqual(['new', 'old', 'a', 'z'])
  })

  it('finds who needs chasing and sorts by paid-until, soonest first (P33.4)', () => {
    const sub = (paidUntil: string | null, status: 'active' | 'cancelled' = 'active') =>
      ({ coachId: 'x', plan: null, status, paidUntil, note: null, updatedAt: '2026-12-01T00:00:00Z' })
    const rows = [
      { ...ana, subscription: sub('2027-01-31') },
      { ...beto },
      { ...cruz, subscription: sub('2026-12-01') },
      { ...coach('dani'), subscription: sub(null, 'cancelled') },
    ]
    expect(needsPayment(rows, '2026-12-14').map((c) => c.id)).toEqual(['beto', 'cruz', 'dani'])
    expect(defaultDirection('paidUntil')).toBe('asc')
    expect(sortCoaches(rows, 'paidUntil', 'asc').map((c) => c.id)).toEqual(['cruz', 'ana', 'beto', 'dani'])
  })

  it('gives today as a local calendar date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })
})
