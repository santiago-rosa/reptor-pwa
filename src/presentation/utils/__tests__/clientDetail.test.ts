import { describe, it, expect } from 'vitest'
import { authorOf, countWorkoutsSince, finishedSessions, groupByPlan, isAuthoredBy, isClientDetailTab } from '../clientDetail'
import type { Plan } from '@/domain/entities/Plan'
import type { Routine } from '@/domain/entities/Routine'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const routine = (o: Partial<Routine>): Routine => ({ id: 'r', name: 'R', exercises: [], ...o })
const session = (o: Partial<WorkoutSession>): WorkoutSession => ({ id: 's', title: 'S', startedAt: '2026-12-01T10:00:00Z', exercises: [], ...o })

describe('clientDetail utils', () => {
  it('validates tab ids', () => {
    expect(isClientDetailTab('history')).toBe(true)
    expect(isClientDetailTab('nope')).toBe(false)
    expect(isClientDetailTab(null)).toBe(false)
  })

  it('labels the author from the trainer’s point of view', () => {
    expect(authorOf({ createdBy: 't', userId: 'c' }, 't')).toEqual({ kind: 'you', label: 'By you' })
    expect(authorOf({ createdBy: 'c', userId: 'c' }, 't')).toEqual({ kind: 'client', label: 'Self-created' })
    expect(authorOf({ createdBy: 't2', createdByName: 'Coach Alex', userId: 'c' }, 't')).toEqual({ kind: 'trainer', label: 'By Coach Alex' })
    expect(authorOf({ createdBy: 't2', userId: 'c' }, 't').label).toBe('Another trainer')
    expect(authorOf({ createdBy: null, userId: 'c' }, 't').kind).toBe('unknown')
  })

  it('groups routines under their plan, with orphans separate', () => {
    const plans: Plan[] = [{ id: 'p2', name: 'Zeta' }, { id: 'p1', name: 'Alpha' }]
    const routines = [
      routine({ id: 'a', name: 'Push', planId: 'p1' }),
      routine({ id: 'b', name: 'Legs', planId: 'p1' }),
      routine({ id: 'c', name: 'Solo', planId: null }),
      routine({ id: 'd', name: 'Ghost', planId: 'gone' }),
    ]
    const { groups, loose } = groupByPlan(plans, routines)
    expect(groups.map((g) => g.plan.name)).toEqual(['Alpha', 'Zeta'])
    expect(groups[0]!.routines.map((r) => r.name)).toEqual(['Legs', 'Push'])
    expect(groups[1]!.routines).toEqual([])
    expect(loose.map((r) => r.name)).toEqual(['Ghost', 'Solo'])
  })

  it('keeps only finished sessions, newest first, and counts recent ones', () => {
    const now = new Date('2026-12-02T12:00:00Z')
    const list = [
      session({ id: 'old', startedAt: '2026-11-01T10:00:00Z', finishedAt: '2026-11-01T11:00:00Z' }),
      session({ id: 'new', startedAt: '2026-12-01T10:00:00Z', finishedAt: '2026-12-01T11:00:00Z' }),
      session({ id: 'open', startedAt: '2026-12-02T10:00:00Z', finishedAt: null }),
    ]
    expect(finishedSessions(list).map((s) => s.id)).toEqual(['new', 'old'])
    expect(countWorkoutsSince(list, 7, now)).toBe(1)
    expect(countWorkoutsSince(list, 35, now)).toBe(2)
  })
})

describe('isAuthoredBy', () => {
  it('lets only the author manage an item', () => {
    expect(isAuthoredBy({ createdBy: 't' }, 't')).toBe(true)
    expect(isAuthoredBy({ createdBy: 'c-1' }, 't')).toBe(false)
    expect(isAuthoredBy({ createdBy: null }, 't')).toBe(false)
    expect(isAuthoredBy({ createdBy: 't' }, undefined)).toBe(false)
  })
})
