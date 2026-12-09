import { describe, it, expect } from 'vitest'
import type { Exercise } from '@/domain/entities/Exercise'
import { pickableExercises, pickScopeFromDraft } from '../pickableExercises'

const ex = (id: string, createdBy: string | null = null, archivedAt: string | null = null): Exercise => ({
  id,
  name: id,
  muscleGroups: [],
  equipment: 'other',
  createdBy,
  archivedAt,
})

const all = [
  ex('catalog'),
  ex('legacy-cache-row'), // cached before P23.1: no createdBy at all
  ex('mine', 'me'),
  ex('mine-archived', 'me', '2026-12-01T00:00:00Z'),
  ex('client-a', 'a'),
  ex('client-b', 'b'),
  ex('my-coach', 'coach'),
]
const ids = (list: Exercise[]) => list.map((e) => e.id)

describe('pickableExercises (P23.2)', () => {
  it('own routines and workouts: catalog and my own live exercises', () => {
    expect(ids(pickableExercises(all, 'me', { kind: 'own' }))).toEqual(['catalog', 'legacy-cache-row', 'mine'])
  })

  it("a client's routine: also that client's exercises, not other clients'", () => {
    expect(ids(pickableExercises(all, 'me', { kind: 'client', clientId: 'a' }))).toEqual([
      'catalog',
      'legacy-cache-row',
      'mine',
      'client-a',
    ])
  })

  it('templates: catalog and my own', () => {
    expect(ids(pickableExercises(all, 'me', { kind: 'templates' }))).toEqual(['catalog', 'legacy-cache-row', 'mine'])
  })

  it('signed out: catalog only', () => {
    expect(ids(pickableExercises(all, null, { kind: 'own' }))).toEqual(['catalog', 'legacy-cache-row'])
  })

  it('maps routine draft scopes', () => {
    expect(pickScopeFromDraft(null)).toEqual({ kind: 'own' })
    expect(pickScopeFromDraft('templates')).toEqual({ kind: 'templates' })
    expect(pickScopeFromDraft('client-uuid')).toEqual({ kind: 'client', clientId: 'client-uuid' })
  })
})
