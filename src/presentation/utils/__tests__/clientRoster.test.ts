import { describe, it, expect } from 'vitest'
import { filterRoster, countByStatus, clientDisplayName, formatLastWorkout, formatVolume, formatWorkoutCount } from '../clientRoster'
import type { TrainerClient } from '@/domain/entities/TrainerClient'

const base: TrainerClient = {
  id: '1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111', status: 'active',
}
const roster: TrainerClient[] = [
  base,
  { ...base, id: '2', clientId: 'c2', clientName: null, clientEmail: 'john@x.co' },
  { ...base, id: '3', clientId: null, clientName: null, clientEmail: null, inviteEmail: 'sam@x.co', status: 'pending' },
  { ...base, id: '4', clientId: null, clientName: null, clientEmail: null, status: 'pending' },
  { ...base, id: '5', clientId: 'c5', clientName: 'Old Client', clientEmail: 'old@x.co', status: 'archived' },
]

describe('clientRoster', () => {
  it('filters by tab', () => {
    expect(filterRoster(roster, 'active', '').map((c) => c.id)).toEqual(['1', '2'])
    expect(filterRoster(roster, 'pending', '').map((c) => c.id)).toEqual(['3', '4'])
    expect(filterRoster(roster, 'archived', '').map((c) => c.id)).toEqual(['5'])
  })

  it('searches name and emails case-insensitively within the tab', () => {
    expect(filterRoster(roster, 'active', '  MARIA ').map((c) => c.id)).toEqual(['1'])
    expect(filterRoster(roster, 'active', 'john@').map((c) => c.id)).toEqual(['2'])
    expect(filterRoster(roster, 'pending', 'sam').map((c) => c.id)).toEqual(['3'])
    expect(filterRoster(roster, 'archived', 'maria')).toEqual([])
  })

  it('counts by status', () => {
    expect(countByStatus(roster)).toEqual({ active: 2, pending: 2, archived: 1 })
  })

  it('picks the best display name', () => {
    expect(clientDisplayName(roster[0]!)).toBe('Maria Lopez')
    expect(clientDisplayName(roster[1]!)).toBe('john@x.co')
    expect(clientDisplayName(roster[2]!)).toBe('sam@x.co')
    expect(clientDisplayName(roster[3]!)).toBe('Link invite')
  })

  it('formats last workout relative to now', () => {
    const now = new Date(2026, 11, 10, 15, 0)
    expect(formatLastWorkout(null, now)).toBe('No workouts yet')
    expect(formatLastWorkout(new Date(2026, 11, 10, 8, 0), now)).toBe('Today')
    expect(formatLastWorkout(new Date(2026, 11, 9, 23, 0), now)).toBe('Yesterday')
    expect(formatLastWorkout(new Date(2026, 11, 6, 12, 0), now)).toBe('4 days ago')
    expect(formatLastWorkout(new Date(2026, 10, 1), now)).toMatch(/Nov/)
    expect(formatLastWorkout('garbage', now)).toBe('No workouts yet')
  })

  it('formats workout counts and volume the same way everywhere (P19.3)', () => {
    expect(formatWorkoutCount(0)).toBe('0 workouts')
    expect(formatWorkoutCount(1)).toBe('1 workout')
    expect(formatWorkoutCount(3)).toBe('3 workouts')
    expect(formatVolume(0)).toBe('0 kg')
    expect(formatVolume(12450.4)).toBe('12,450 kg')
  })
})
