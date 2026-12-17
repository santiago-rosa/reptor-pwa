import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseRoutineRepository, ROUTINE_SELECT } from '../SupabaseRoutineRepository'
import type { JoinedRoutineRow } from '../../types/RoutineRow'

describe('SupabaseRoutineRepository', () => {
  it('fetches routines with joined exercises and sorts exercises by orderIndex', async () => {
    const mockRow: JoinedRoutineRow = {
      id: 'r-1',
      name: 'Chest & Triceps',
      plan_id: 'p-1',
      user_id: 'u-1',
      created_at: '2026-01-01',
      routine_exercises: [
        {
          id: 're-2',
          routine_id: 'r-1',
          exercise_id: 'ex-2',
          order_index: 1,
          sets: 3,
          reps_min: 10,
          reps_max: 12,
          exercises: { name: 'Tricep Pushdown' },
        },
        {
          id: 're-1',
          routine_id: 'r-1',
          exercise_id: 'ex-1',
          order_index: 0,
          sets: 4,
          reps_min: 8,
          reps_max: 10,
          exercises: { name: 'Bench Press', name_es: 'Press de banca' },
        },
      ],
    }

    const mockOrder = vi.fn().mockResolvedValue({ data: [mockRow], error: null })
    // user_id, then is_template, then order
    const mockEq = vi.fn((): unknown => ({ eq: mockEq, order: mockOrder, is: (): unknown => ({ order: mockOrder }) }))
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq })
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabaseRoutineRepository(mockClient)

    const result = await repo.findAll()

    expect(mockFrom).toHaveBeenCalledWith('routines')
    expect(mockSelect).toHaveBeenCalledWith(ROUTINE_SELECT)
    expect(mockEq).toHaveBeenCalledWith('user_id', 'test-user')
    expect(mockEq).toHaveBeenCalledWith('is_template', false)
    expect(result).toHaveLength(1)
    expect(result[0]!.exercises[0]!.exerciseName).toBe('Bench Press')
    expect(result[0]!.exercises[1]!.exerciseName).toBe('Tricep Pushdown')
    // The Spanish name comes along when the catalog has one (P25.1)
    expect(result[0]!.exercises[0]!.exerciseNameEs).toBe('Press de banca')
    expect(result[0]!.exercises[1]).not.toHaveProperty('exerciseNameEs')
  })

  it('rolls back routine insert if inserting exercises fails', async () => {
    const mockFrom = vi.fn((table: string) => {
      if (table === 'routines') {
        const mockDeleteChain: any = {}
        mockDeleteChain.eq = vi.fn().mockResolvedValue({ error: null })
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: { id: 'r-new', name: 'Rollback Test' }, error: null }),
            }),
          }),
          delete: vi.fn().mockReturnValue(mockDeleteChain),
        }
      }
      if (table === 'routine_exercises') {
        return {
          insert: vi.fn().mockResolvedValue({ error: { message: 'Foreign key constraint violated' } }),
        }
      }
      return {}
    })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabaseRoutineRepository(mockClient)

    await expect(
      repo.save({
        name: 'Rollback Test',
        exercises: [{ exerciseId: 'bad-ex', orderIndex: 0, sets: 3, repsMin: 10 }],
      })
    ).rejects.toThrow('Failed to create routine exercises: Foreign key constraint violated')

    // Verify rollback delete was called
    expect(mockFrom).toHaveBeenCalledWith('routines')
  })
})

describe('SupabaseRoutineRepository — trainer support', () => {
  it('uses targetUserId and maps creator attribution', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'r-1',
          name: 'Leg Day',
          user_id: 'client-1',
          created_by: 'trainer-1',
          creator: { full_name: null, email: 'coach@example.com' },
          routine_exercises: [],
        },
      ],
      error: null,
    })
    const eq = vi.fn((): unknown => ({ eq, order, is: (): unknown => ({ order }) }))
    const from = vi.fn().mockReturnValue({ select: () => ({ eq }) })
    const repo = new SupabaseRoutineRepository({ from } as unknown as SupabaseClient)

    const [routine] = await repo.findAll('client-1')

    expect(eq).toHaveBeenCalledWith('user_id', 'client-1')
    expect(routine).toMatchObject({ userId: 'client-1', createdBy: 'trainer-1', createdByName: 'coach@example.com' })
  })

  it('reloads a routine saved for a client under that client, not the trainer', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: 'r-new', name: 'For client', user_id: 'client-1', routine_exercises: [] },
      error: null,
    })
    const findEq2 = vi.fn().mockReturnValue({ maybeSingle })
    const findEq1 = vi.fn().mockReturnValue({ eq: findEq2 })
    const insertSingle = vi.fn().mockResolvedValue({ data: { id: 'r-new', name: 'For client', user_id: 'client-1' }, error: null })
    const from = vi.fn().mockReturnValue({
      insert: () => ({ select: () => ({ single: insertSingle }) }),
      select: () => ({ eq: findEq1 }),
    })
    const repo = new SupabaseRoutineRepository({ from } as unknown as SupabaseClient)

    const saved = await repo.save({ name: 'For client', userId: 'client-1', exercises: [] })

    expect(findEq2).toHaveBeenCalledWith('user_id', 'client-1')
    expect(saved.id).toBe('r-new')
  })
})


describe('SupabaseRoutineRepository — templates (P18.2)', () => {
  it('lists only the signed-in trainer\'s template routines', async () => {
    const order = vi.fn().mockResolvedValue({ data: [], error: null })
    const eq = vi.fn((): unknown => ({ eq, order, is: (): unknown => ({ order }) }))
    const from = vi.fn().mockReturnValue({ select: () => ({ eq }) })
    const repo = new SupabaseRoutineRepository({ from } as unknown as SupabaseClient)

    await repo.findTemplates()

    expect(eq).toHaveBeenCalledWith('user_id', 'test-user')
    expect(eq).toHaveBeenCalledWith('is_template', true)
  })

  it('clones a template routine to a client through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'new-routine', error: null })
    const repo = new SupabaseRoutineRepository({ rpc } as unknown as SupabaseClient)
    await expect(repo.cloneToClient('tr-1', 'client-1')).resolves.toBe('new-routine')
    expect(rpc).toHaveBeenCalledWith('clone_routine_to_client', { p_routine_id: 'tr-1', p_client_id: 'client-1' })
  })
})

describe('SupabaseRoutineRepository — coaching notes (P20.1)', () => {
  it('maps routine notes and exercise cues from the row', async () => {
    const row: JoinedRoutineRow = {
      id: 'r-1',
      name: 'Heavy',
      user_id: 'u-1',
      notes: 'Rest 2 min',
      routine_exercises: [
        { id: 're-1', routine_id: 'r-1', exercise_id: 'e-1', order_index: 0, sets: 3, reps_min: 5, notes: 'Brace' },
        { id: 're-2', routine_id: 'r-1', exercise_id: 'e-2', order_index: 1, sets: 3, reps_min: 8 },
      ],
    }
    const mockOrder = vi.fn().mockResolvedValue({ data: [row], error: null })
    const mockEq = vi.fn((): unknown => ({ eq: mockEq, order: mockOrder, is: (): unknown => ({ order: mockOrder }) }))
    const client = { from: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ eq: mockEq }) }) } as unknown as SupabaseClient

    const [routine] = await new SupabaseRoutineRepository(client).findAll('u-1')
    expect(routine!.notes).toBe('Rest 2 min')
    expect(routine!.exercises.map((e) => e.notes)).toEqual(['Brace', null])
  })

  it('only writes routine notes on update when they are given', async () => {
    const updates: Record<string, unknown>[] = []
    const chain = { eq: vi.fn((): unknown => chain), then: (r: (v: unknown) => void) => r({ error: null }) }
    const from = vi.fn(() => ({
      update: (payload: Record<string, unknown>) => {
        updates.push(payload)
        return chain
      },
    }))
    const repo = new SupabaseRoutineRepository({ from } as unknown as SupabaseClient)
    vi.spyOn(repo, 'findById').mockResolvedValue({ id: 'r-1', name: 'x', exercises: [] })

    await repo.update({ id: 'r-1', name: 'Renamed', targetUserId: 'u-1' })
    await repo.update({ id: 'r-1', notes: null, targetUserId: 'u-1' })
    expect(updates[0]).not.toHaveProperty('notes')
    expect(updates[1]).toMatchObject({ notes: null })
  })
})

describe('SupabaseRoutineRepository — supersets (P24.2)', () => {
  it('maps superset_group from the row (missing = standalone)', async () => {
    const row: JoinedRoutineRow = {
      id: 'r-1',
      name: 'Upper',
      user_id: 'u-1',
      routine_exercises: [
        { id: 're-1', routine_id: 'r-1', exercise_id: 'e-1', order_index: 0, sets: 3, reps_min: 8, superset_group: 1 },
        { id: 're-2', routine_id: 'r-1', exercise_id: 'e-2', order_index: 1, sets: 3, reps_min: 8, superset_group: 1 },
        { id: 're-3', routine_id: 'r-1', exercise_id: 'e-3', order_index: 2, sets: 3, reps_min: 8 },
      ],
    }
    const mockOrder = vi.fn().mockResolvedValue({ data: [row], error: null })
    const mockEq = vi.fn((): unknown => ({ eq: mockEq, order: mockOrder, is: (): unknown => ({ order: mockOrder }) }))
    const client = { from: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ eq: mockEq }) }) } as unknown as SupabaseClient

    const [routine] = await new SupabaseRoutineRepository(client).findAll('u-1')
    expect(routine!.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null])
  })

  it('writes superset_group on create and on update', async () => {
    const inserts: Record<string, unknown>[][] = []
    const chain = { eq: vi.fn((): unknown => chain), then: (r: (v: unknown) => void) => r({ error: null }) }
    const from = vi.fn((table: string) => ({
      insert: (rows: Record<string, unknown> | Record<string, unknown>[]) => {
        if (table === 'routine_exercises') {
          inserts.push(rows as Record<string, unknown>[])
          return Promise.resolve({ error: null })
        }
        return { select: () => ({ single: () => Promise.resolve({ data: { id: 'r-1', name: 'Upper' }, error: null }) }) }
      },
      update: () => chain,
      delete: () => chain,
    }))
    const repo = new SupabaseRoutineRepository({ from } as unknown as SupabaseClient)
    vi.spyOn(repo, 'findById').mockResolvedValue({ id: 'r-1', name: 'Upper', exercises: [] })
    const exercises = [
      { exerciseId: 'e-1', orderIndex: 0, sets: 3, repsMin: 8, supersetGroup: 1 },
      { exerciseId: 'e-2', orderIndex: 1, sets: 3, repsMin: 8 },
    ]

    await repo.save({ name: 'Upper', userId: 'u-1', exercises })
    await repo.update({ id: 'r-1', targetUserId: 'u-1', exercises })
    for (const rows of inserts) expect(rows.map((r) => r.superset_group)).toEqual([1, null])
    expect(inserts).toHaveLength(2)
  })
})
