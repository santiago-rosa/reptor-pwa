import { describe, it, expect } from 'vitest'
import { authorOf, countWorkoutsSince, finishedSessions, groupByPlan, isAuthoredBy, isClientDetailTab, volumeSince } from '../clientDetail'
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
    // A co-coach's items never reach a coach since P30.1 (RLS); if one did, it isn't attributed
    expect(authorOf({ createdBy: 't2', createdByName: 'Coach Alex', userId: 'c' }, 't')).toEqual({ kind: 'unknown', label: 'Unknown author' })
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

  it('volumeSince: completed sets of finished sessions started in the window (same rule as the roster stats)', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    const set = (weightKg: number, reps: number, isCompleted = true) => ({ setNumber: 1, weightKg, reps, isCompleted })
    const sessions = [
      session({ id: 'recent', startedAt: '2026-12-09T10:00:00Z', finishedAt: '2026-12-09T11:00:00Z',
        exercises: [{ exerciseId: 'e', orderIndex: 0, sets: [set(100, 5), set(80, 10), set(200, 1, false)] }] }),
      session({ id: 'old', startedAt: '2026-12-01T10:00:00Z', finishedAt: '2026-12-01T11:00:00Z',
        exercises: [{ exerciseId: 'e', orderIndex: 0, sets: [set(500, 10)] }] }),
      session({ id: 'open', startedAt: '2026-12-10T10:00:00Z', finishedAt: null,
        exercises: [{ exerciseId: 'e', orderIndex: 0, sets: [set(300, 10)] }] }),
    ]
    expect(volumeSince(sessions, 7, now)).toBe(1300)
    expect(volumeSince(sessions, 30, now)).toBe(6300)
    expect(volumeSince([], 7, now)).toBe(0)
  })

  it('volumeSince leaves warm-up sets out (P24.1, same rule as the roster stats)', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    const sessions = [
      session({ id: 'today', startedAt: '2026-12-10T08:00:00Z', finishedAt: '2026-12-10T09:00:00Z',
        exercises: [{ exerciseId: 'e', orderIndex: 0, sets: [
          { setNumber: 1, weightKg: 60, reps: 10, isCompleted: true, setType: 'warmup' },
          { setNumber: 2, weightKg: 100, reps: 5, isCompleted: true },
          { setNumber: 3, weightKg: 70, reps: 8, isCompleted: true, setType: 'drop' },
        ] }] }),
    ]
    expect(volumeSince(sessions, 7, now)).toBe(100 * 5 + 70 * 8)
  })
})
