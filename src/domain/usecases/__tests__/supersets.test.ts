import { describe, it, expect, vi } from 'vitest'
import { normalizeSupersetGroups, type Groupable } from '../../entities/Superset'
import type { Routine } from '../../entities/Routine'
import type { IRoutineRepository } from '../../repositories/IRoutineRepository'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'
import type { WorkoutSession } from '../../entities/WorkoutSession'
import { CreateRoutine } from '../CreateRoutine'
import { UpdateRoutine } from '../UpdateRoutine'
import { StartSession } from '../StartSession'
import { FinishSession } from '../FinishSession'

const groups = (items: Groupable[]) => normalizeSupersetGroups(items).map((i) => i.supersetGroup)
const ex = (orderIndex: number, supersetGroup?: number | null) => ({ orderIndex, supersetGroup })

describe('normalizeSupersetGroups (P24.2)', () => {
  it('numbers adjacent runs 1..n in order and leaves standalone exercises null', () => {
    expect(groups([ex(0, 7), ex(1, 7), ex(2), ex(3, 3), ex(4, 3), ex(5, 3)])).toEqual([1, 1, null, 2, 2, 2])
  })

  it('drops a superset of one (e.g. after its partner was removed)', () => {
    expect(groups([ex(0, 1), ex(1), ex(2, 2), ex(3, 2)])).toEqual([null, null, 1, 1])
  })

  it('splits a value that reappears after a gap into separate supersets', () => {
    expect(groups([ex(0, 1), ex(1, 1), ex(2), ex(3, 1), ex(4, 1)])).toEqual([1, 1, null, 2, 2])
  })

  it('splits two different groups that touch', () => {
    expect(groups([ex(0, 5), ex(1, 5), ex(2, 9), ex(3, 9)])).toEqual([1, 1, 2, 2])
  })

  it('follows orderIndex, not array order, and keeps the array order and other fields', () => {
    const items = [{ id: 'c', orderIndex: 2, supersetGroup: 4 }, { id: 'a', orderIndex: 0 }, { id: 'b', orderIndex: 1, supersetGroup: 4 }]
    expect(normalizeSupersetGroups(items)).toEqual([
      { id: 'c', orderIndex: 2, supersetGroup: 1 },
      { id: 'a', orderIndex: 0, supersetGroup: null },
      { id: 'b', orderIndex: 1, supersetGroup: 1 },
    ])
  })

  it('handles no exercises and exercises from before P24.2 (no field)', () => {
    expect(groups([])).toEqual([])
    expect(groups([ex(0), ex(1)])).toEqual([null, null])
  })
})

describe('use cases keep the grouping canonical (P24.2)', () => {
  const repo = () =>
    ({
      save: vi.fn().mockResolvedValue({ id: 'r', name: 'x', exercises: [] }),
      update: vi.fn().mockResolvedValue({ id: 'r', name: 'x', exercises: [] }),
    }) as unknown as IRoutineRepository & { save: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> }
  const input = (g: (number | null)[]) => g.map((supersetGroup, orderIndex) => ({ exerciseId: `e-${orderIndex}`, orderIndex, sets: 3, repsMin: 8, supersetGroup }))

  it('create and update normalize groups before saving', async () => {
    const r = repo()
    await new CreateRoutine(r).execute({ name: 'A', exercises: input([4, 4, 9]) })
    expect(r.save.mock.calls[0]![0].exercises.map((e: Groupable) => e.supersetGroup)).toEqual([1, 1, null])

    await new UpdateRoutine(r).execute({ id: 'r', exercises: input([null, 2, 2, 2]) })
    expect(r.update.mock.calls[0]![0].exercises.map((e: Groupable) => e.supersetGroup)).toEqual([null, 1, 1, 1])
  })

  it('a new workout copies the routine grouping', () => {
    const routine: Routine = {
      id: 'r-1',
      name: 'Upper',
      exercises: [
        { exerciseId: 'bench', orderIndex: 0, sets: 3, repsMin: 8, supersetGroup: 1 },
        { exerciseId: 'row', orderIndex: 1, sets: 3, repsMin: 8, supersetGroup: 1 },
        { exerciseId: 'curl', orderIndex: 2, sets: 3, repsMin: 12 },
      ],
    }
    const session = new StartSession().execute({ routine })
    expect(session.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null])
  })

  it('finishing a workout normalizes its grouping, including sessions queued before P24.2', async () => {
    const save = vi.fn(async (s: WorkoutSession) => s)
    const finish = new FinishSession({ save } as unknown as IWorkoutSessionRepository)
    const base = { id: 's', title: 'W', startedAt: new Date() }
    const sets: never[] = []

    const grouped = await finish.execute({ ...base, exercises: [
      { exerciseId: 'a', orderIndex: 0, sets, supersetGroup: 3 },
      { exerciseId: 'b', orderIndex: 1, sets, supersetGroup: 3 },
      { exerciseId: 'c', orderIndex: 2, sets, supersetGroup: 8 },
    ] })
    expect(grouped.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null])

    const old = await finish.execute({ ...base, exercises: [{ exerciseId: 'a', orderIndex: 0, sets }] })
    expect(old.exercises[0]!.supersetGroup).toBeNull()
  })
})
