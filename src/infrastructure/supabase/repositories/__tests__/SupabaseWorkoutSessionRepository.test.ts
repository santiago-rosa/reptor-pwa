import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseWorkoutSessionRepository } from '../SupabaseWorkoutSessionRepository'
import type { JoinedWorkoutSessionRow } from '../../types/WorkoutSessionRow'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

describe('SupabaseWorkoutSessionRepository', () => {
  it('fetches sessions ordered by started_at desc and maps children', async () => {
    const mockRow: JoinedWorkoutSessionRow = {
      id: 'session-1',
      title: 'Full Body',
      routine_id: 'r-1',
      user_id: 'u-1',
      started_at: '2026-01-01T10:00:00Z',
      finished_at: '2026-01-01T11:00:00Z',
      session_exercises: [
        {
          id: 'se-1',
          session_id: 'session-1',
          exercise_id: 'ex-squat',
          order_index: 0,
          exercises: { name: 'Squat', name_es: 'Sentadilla' },
          session_sets: [
            {
              id: 'set-1',
              session_exercise_id: 'se-1',
              set_number: 1,
              weight_kg: 100,
              reps: 5,
              rpe: 8,
              is_completed: true,
            },
          ],
        },
      ],
    }

    const mockOrder = vi.fn().mockResolvedValue({ data: [mockRow], error: null })
    const mockEq = vi.fn().mockReturnValue({ order: mockOrder })
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq })
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabaseWorkoutSessionRepository(mockClient)

    const result = await repo.findAll()

    expect(mockFrom).toHaveBeenCalledWith('workout_sessions')
    expect(mockEq).toHaveBeenCalledWith('user_id', 'test-user')
    expect(mockOrder).toHaveBeenCalledWith('started_at', { ascending: false })
    expect(result).toHaveLength(1)
    expect(result[0]!.title).toBe('Full Body')
    expect(result[0]!.exercises[0]!.exerciseName).toBe('Squat')
    // The catalog's Spanish name rides along for display (P25.1)
    expect(result[0]!.exercises[0]!.exerciseNameEs).toBe('Sentadilla')
    expect(result[0]!.exercises[0]!.sets[0]!.weightKg).toBe(100)
    expect(result[0]!.exercises[0]!.sets[0]!.rpe).toBe(8)
    expect(result[0]!.exercises[0]!.sets[0]!.isCompleted).toBe(true)
    // A row from before P24.1 (or without the column) reads as a normal set
    expect(result[0]!.exercises[0]!.sets[0]!.setType).toBe('normal')
  })

  it('maps set_type both ways; a set without a type (queued by an older app) saves as normal (P24.1)', async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 's-t', title: 'Legs', started_at: '2026-01-01T12:00:00Z', finished_at: '2026-01-01T13:00:00Z',
        session_exercises: [{
          id: 'se-t', session_id: 's-t', exercise_id: 'ex-squat', order_index: 0,
          session_sets: [
            { id: 'a', session_exercise_id: 'se-t', set_number: 1, weight_kg: 60, reps: 10, is_completed: true, set_type: 'warmup' },
            { id: 'b', session_exercise_id: 'se-t', set_number: 2, weight_kg: 100, reps: 5, is_completed: true, set_type: 'drop' },
          ],
        }],
      },
      error: null,
    })
    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockFrom = vi.fn(() => ({ upsert: mockUpsert, select: vi.fn().mockReturnValue(mockChain) }))
    const repo = new SupabaseWorkoutSessionRepository({ from: mockFrom } as unknown as SupabaseClient)

    const saved = await repo.save({
      id: 's-t', title: 'Legs', startedAt: '2026-01-01T12:00:00Z', finishedAt: '2026-01-01T13:00:00Z',
      exercises: [{
        id: 'se-t', exerciseId: 'ex-squat', orderIndex: 0,
        sets: [
          { id: 'a', setNumber: 1, weightKg: 60, reps: 10, isCompleted: true, setType: 'warmup' },
          { id: 'b', setNumber: 2, weightKg: 100, reps: 5, isCompleted: true },
        ],
      }],
    })

    expect(mockUpsert).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'a', set_type: 'warmup' }),
      expect.objectContaining({ id: 'b', set_type: 'normal' }),
    ])
    expect(saved.exercises[0]!.sets.map((s) => s.setType)).toEqual(['warmup', 'drop'])
  })

  it('maps superset_group both ways; a workout without grouping saves standalone exercises (P24.2)', async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 's-g', title: 'Upper', started_at: '2026-01-01T12:00:00Z', finished_at: '2026-01-01T13:00:00Z',
        session_exercises: [
          { id: 'se-a', session_id: 's-g', exercise_id: 'bench', order_index: 0, superset_group: 1, session_sets: [] },
          { id: 'se-b', session_id: 's-g', exercise_id: 'row', order_index: 1, superset_group: 1, session_sets: [] },
          { id: 'se-c', session_id: 's-g', exercise_id: 'curl', order_index: 2, session_sets: [] },
        ],
      },
      error: null,
    })
    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockFrom = vi.fn(() => ({ upsert: mockUpsert, select: vi.fn().mockReturnValue(mockChain) }))
    const repo = new SupabaseWorkoutSessionRepository({ from: mockFrom } as unknown as SupabaseClient)

    const saved = await repo.save({
      id: 's-g', title: 'Upper', startedAt: '2026-01-01T12:00:00Z', finishedAt: '2026-01-01T13:00:00Z',
      exercises: [
        { id: 'se-a', exerciseId: 'bench', orderIndex: 0, supersetGroup: 1, sets: [] },
        { id: 'se-b', exerciseId: 'row', orderIndex: 1, supersetGroup: 1, sets: [] },
        { id: 'se-c', exerciseId: 'curl', orderIndex: 2, sets: [] },
      ],
    })

    expect(mockUpsert).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'se-a', superset_group: 1 }),
      expect.objectContaining({ id: 'se-b', superset_group: 1 }),
      expect.objectContaining({ id: 'se-c', superset_group: null }),
    ])
    expect(saved.exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null])
  })

  it("maps the athlete's note both ways (P24.3)", async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 's-n', title: 'Legs', started_at: '2026-01-01T12:00:00Z', finished_at: '2026-01-01T13:00:00Z',
        session_exercises: [
          { id: 'se-a', session_id: 's-n', exercise_id: 'press', order_index: 0, notes: 'Seat on 4', session_sets: [] },
          { id: 'se-b', session_id: 's-n', exercise_id: 'curl', order_index: 1, session_sets: [] },
        ],
      },
      error: null,
    })
    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockFrom = vi.fn(() => ({ upsert: mockUpsert, select: vi.fn().mockReturnValue(mockChain) }))
    const repo = new SupabaseWorkoutSessionRepository({ from: mockFrom } as unknown as SupabaseClient)

    const saved = await repo.save({
      id: 's-n', title: 'Legs', startedAt: '2026-01-01T12:00:00Z', finishedAt: '2026-01-01T13:00:00Z',
      exercises: [
        { id: 'se-a', exerciseId: 'press', orderIndex: 0, athleteNotes: 'Seat on 4', sets: [] },
        { id: 'se-b', exerciseId: 'curl', orderIndex: 1, sets: [] },
      ],
    })
    expect(mockUpsert).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'se-a', notes: 'Seat on 4' }),
      expect.objectContaining({ id: 'se-b', notes: null }),
    ])
    expect(saved.exercises.map((e) => e.athleteNotes)).toEqual(['Seat on 4', null])
  })

  it('maps the "How did you feel?" rating and note both ways (P24.4)', async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 's-f', title: 'Legs', started_at: '2026-01-01T12:00:00Z', finished_at: '2026-01-01T13:00:00Z',
        feeling: 4, feeling_note: 'Slept badly', session_exercises: [],
      },
      error: null,
    })
    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockFrom = vi.fn(() => ({ upsert: mockUpsert, select: vi.fn().mockReturnValue(mockChain) }))
    const repo = new SupabaseWorkoutSessionRepository({ from: mockFrom } as unknown as SupabaseClient)

    const saved = await repo.save({
      id: 's-f', title: 'Legs', startedAt: '2026-01-01T12:00:00Z', finishedAt: '2026-01-01T13:00:00Z',
      feeling: 4, feelingNote: ' Slept badly ', exercises: [],
    })
    expect(mockUpsert).toHaveBeenCalledWith(expect.objectContaining({ id: 's-f', feeling: 4, feeling_note: 'Slept badly' }))
    expect([saved.feeling, saved.feelingNote]).toEqual([4, 'Slept badly'])

    // Not rated (or a queued workout from before P24.4) saves null
    await repo.save({ id: 's-f', title: 'Legs', startedAt: '2026-01-01T12:00:00Z', exercises: [] })
    expect(mockUpsert).toHaveBeenLastCalledWith(expect.objectContaining({ feeling: null, feeling_note: null }))
  })

  it('edits a finished workout through one RPC call and re-reads it, with the edited marker (P24.5)', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: 's-e', title: 'Fixed', started_at: '2026-01-01T12:00:00Z', finished_at: '2026-01-01T13:00:00Z', edited_at: '2026-01-02T09:00:00Z', session_exercises: [] },
      error: null,
    })
    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockFrom = vi.fn(() => ({ select: vi.fn().mockReturnValue(mockChain) }))
    const repo = new SupabaseWorkoutSessionRepository({ from: mockFrom, rpc } as unknown as SupabaseClient)

    const saved = await repo.editFinished({
      sessionId: 's-e', title: 'Fixed', feeling: 3, feelingNote: null,
      exercises: [{ id: 'se-a', athleteNotes: 'Belt on', sets: [{ id: 'set-1', setNumber: 1, weightKg: 100, reps: 5, rpe: null, setType: 'warmup', isCompleted: true }] }],
    })
    expect(rpc).toHaveBeenCalledWith('edit_finished_session', {
      p_session_id: 's-e', p_title: 'Fixed', p_feeling: 3, p_feeling_note: null,
      p_exercises: [{ id: 'se-a', notes: 'Belt on', sets: [{ id: 'set-1', weight_kg: 100, reps: 5, rpe: null, set_type: 'warmup', duration_seconds: null, is_completed: true }] }],
    })
    expect(saved.editedAt).toBe('2026-01-02T09:00:00Z')
    // No upsert and never a delete: an edit can't fall back to the new-workout save path
    expect(mockFrom).toHaveBeenCalledTimes(1)
  })

  it('passes a refused edit on as an error (P24.5)', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Workout not found' } })
    const repo = new SupabaseWorkoutSessionRepository({ from: vi.fn(), rpc } as unknown as SupabaseClient)
    await expect(repo.editFinished({ sessionId: 's', title: 'T', feeling: null, feelingNote: null, exercises: [] })).rejects.toThrow('Workout not found')
  })

  it('saves session, exercises, and sets via upsert with correct column names', async () => {
    const sessionToSave: WorkoutSession = {
      id: 'session-2',
      title: 'Arms',
      routineId: null,
      userId: 'u-1',
      startedAt: '2026-01-01T12:00:00Z',
      finishedAt: '2026-01-01T13:00:00Z',
      exercises: [
        {
          id: 'se-2',
          sessionId: 'session-2',
          exerciseId: 'ex-curl',
          exerciseName: 'Bicep Curl',
          orderIndex: 0,
          sets: [
            {
              id: 'set-2',
              sessionExerciseId: 'se-2',
              setNumber: 1,
              weightKg: 15,
              reps: 12,
              isCompleted: true,
            },
          ],
        },
      ],
    }

    const mockUpsert = vi.fn().mockResolvedValue({ error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'session-2',
        title: 'Arms',
        started_at: '2026-01-01T12:00:00Z',
        finished_at: '2026-01-01T13:00:00Z',
        session_exercises: [
          {
            id: 'se-2',
            session_id: 'session-2',
            exercise_id: 'ex-curl',
            order_index: 0,
            session_sets: [
              {
                id: 'set-2',
                session_exercise_id: 'se-2',
                set_number: 1,
                weight_kg: 15,
                reps: 12,
                is_completed: true,
              },
            ],
          },
        ],
      },
      error: null,
    })

    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockSelect = vi.fn().mockReturnValue(mockChain)

    const mockFrom = vi.fn((table: string) => {
      if (table === 'workout_sessions') {
        return {
          upsert: mockUpsert,
          select: mockSelect,
        }
      }
      return {
        upsert: mockUpsert,
      }
    })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabaseWorkoutSessionRepository(mockClient)

    const result = await repo.save(sessionToSave)

    expect(mockFrom).toHaveBeenCalledWith('workout_sessions')
    expect(mockFrom).toHaveBeenCalledWith('session_exercises')
    expect(mockFrom).toHaveBeenCalledWith('session_sets')

    // Verify session_exercises upsert payload uses session_id (not workout_session_id)
    expect(mockUpsert).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'se-2',
        session_id: 'session-2',
        exercise_id: 'ex-curl',
        order_index: 0,
      }),
    ])

    // Verify session_sets upsert payload uses set_number (not order_index)
    expect(mockUpsert).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'set-2',
        session_exercise_id: 'se-2',
        set_number: 1,
        weight_kg: 15,
        reps: 12,
        is_completed: true,
      }),
    ])

    expect(mockChain.eq).toHaveBeenCalledWith('id', 'session-2')
    expect(mockChain.eq).toHaveBeenCalledWith('user_id', 'test-user')
    expect(result.id).toBe('session-2')
  })

  describe('a failed save (exercises or sets)', () => {
    const sessionToSave: WorkoutSession = {
      id: 'session-fail',
      title: 'Rollback Test',
      startedAt: '2026-01-01T12:00:00Z',
      exercises: [
        {
          id: 'se-fail',
          sessionId: 'session-fail',
          exerciseId: 'ex-1',
          orderIndex: 0,
          sets: [{ id: 'set-fail', sessionExerciseId: 'se-fail', setNumber: 1, weightKg: 50, reps: 5, isCompleted: true }],
        },
      ],
    }

    /** `existing`: what the "is it already saved?" check finds; `failAt`: which step fails */
    const clientWith = (existing: { data: unknown; error: unknown }, failAt: 'session_exercises' | 'session_sets') => {
      const deleteEq = vi.fn().mockResolvedValue({ error: null })
      const remove = vi.fn().mockReturnValue({ eq: deleteEq })
      const check: any = { maybeSingle: vi.fn().mockResolvedValue(existing) }
      check.eq = vi.fn().mockReturnValue(check)
      const failing = { error: { message: 'Column not found' } }
      const mockFrom = vi.fn((table: string) => {
        if (table === 'workout_sessions') {
          return { select: vi.fn().mockReturnValue(check), upsert: vi.fn().mockResolvedValue({ error: null }), delete: remove }
        }
        return {
          upsert: vi.fn().mockResolvedValue(table === failAt ? failing : { error: null }),
          delete: remove,
        }
      })
      return { client: { from: mockFrom } as unknown as SupabaseClient, remove, deleteEq, check }
    }

    it('undoes a brand-new upload when its exercises fail', async () => {
      const { client, deleteEq, check } = clientWith({ data: null, error: null }, 'session_exercises')
      await expect(new SupabaseWorkoutSessionRepository(client).save(sessionToSave)).rejects.toThrow(
        'Failed to save session exercises: Column not found'
      )
      expect(check.eq).toHaveBeenCalledWith('id', 'session-fail')
      expect(deleteEq).toHaveBeenCalledWith('id', 'session-fail')
    })

    it('undoes a brand-new upload when its sets fail', async () => {
      const { client, deleteEq } = clientWith({ data: null, error: null }, 'session_sets')
      await expect(new SupabaseWorkoutSessionRepository(client).save(sessionToSave)).rejects.toThrow('Failed to save session sets')
      expect(deleteEq).toHaveBeenCalledWith('id', 'session-fail')
    })

    it('never deletes a workout that was already saved (a re-sync), whichever step fails', async () => {
      for (const failAt of ['session_exercises', 'session_sets'] as const) {
        const { client, remove } = clientWith({ data: { id: 'session-fail' }, error: null }, failAt)
        await expect(new SupabaseWorkoutSessionRepository(client).save(sessionToSave)).rejects.toThrow('Failed to save session')
        expect(remove).not.toHaveBeenCalled()
      }
    })

    it('keeps it when it cannot tell whether the workout was already saved', async () => {
      const { client, remove } = clientWith({ data: null, error: { message: 'timeout' } }, 'session_sets')
      await expect(new SupabaseWorkoutSessionRepository(client).save(sessionToSave)).rejects.toThrow('Failed to save session sets')
      expect(remove).not.toHaveBeenCalled()
    })
  })

  it('uses idempotent upsert with stable IDs across retries', async () => {
    const sessionToSave: WorkoutSession = {
      id: 'session-retry',
      title: 'Retry Push',
      startedAt: '2026-01-01T12:00:00Z',
      finishedAt: '2026-01-01T13:00:00Z',
      exercises: [
        {
          id: 'se-retry',
          sessionId: 'session-retry',
          exerciseId: 'ex-1',
          orderIndex: 0,
          sets: [
            {
              id: 'set-retry',
              sessionExerciseId: 'se-retry',
              setNumber: 1,
              weightKg: 80,
              reps: 8,
              isCompleted: true,
            },
          ],
        },
      ],
    }

    const mockUpsert = vi.fn().mockResolvedValue({ error: null })
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: 'session-retry',
        title: 'Retry Push',
        started_at: '2026-01-01T12:00:00Z',
        finished_at: '2026-01-01T13:00:00Z',
        session_exercises: [],
      },
      error: null,
    })
    const mockChain: any = { maybeSingle: mockMaybeSingle }
    mockChain.eq = vi.fn().mockReturnValue(mockChain)
    const mockSelect = vi.fn().mockReturnValue(mockChain)

    const mockFrom = vi.fn((table: string) => {
      if (table === 'workout_sessions') {
        return { upsert: mockUpsert, select: mockSelect }
      }
      return { upsert: mockUpsert }
    })

    const repo = new SupabaseWorkoutSessionRepository({ from: mockFrom } as unknown as SupabaseClient)

    await repo.save(sessionToSave)
    await repo.save(sessionToSave)

    expect(mockUpsert).toHaveBeenNthCalledWith(1, expect.objectContaining({ id: 'session-retry' }))
    expect(mockUpsert).toHaveBeenNthCalledWith(4, expect.objectContaining({ id: 'session-retry' }))
    expect(mockUpsert).toHaveBeenNthCalledWith(2, [expect.objectContaining({ id: 'se-retry' })])
    expect(mockUpsert).toHaveBeenNthCalledWith(5, [expect.objectContaining({ id: 'se-retry' })])
    expect(mockUpsert).toHaveBeenNthCalledWith(3, [expect.objectContaining({ id: 'set-retry' })])
    expect(mockUpsert).toHaveBeenNthCalledWith(6, [expect.objectContaining({ id: 'set-retry' })])
  })
})

describe('SupabaseWorkoutSessionRepository — trainer support', () => {
  it('reads a client history when targetUserId is provided', async () => {
    const order = vi.fn().mockResolvedValue({ data: [], error: null })
    const eq = vi.fn().mockReturnValue({ order })
    const getUser = vi.fn()
    const from = vi.fn().mockReturnValue({ select: () => ({ eq }) })
    const repo = new SupabaseWorkoutSessionRepository({ from, auth: { getUser } } as unknown as SupabaseClient)

    await repo.findAll('client-1')

    expect(eq).toHaveBeenCalledWith('user_id', 'client-1')
    expect(getUser).not.toHaveBeenCalled()
  })
})

describe('SupabaseWorkoutSessionRepository — coach review (P20.2)', () => {
  it('maps the review fields and the reviewing coach from the row', async () => {
    const row: JoinedWorkoutSessionRow = {
      id: 's-1', title: 'Legs', user_id: 'u-1', started_at: '2026-01-01T10:00:00Z', finished_at: '2026-01-01T11:00:00Z',
      trainer_feedback: 'Brace', reviewed_at: '2026-01-02T09:00:00Z', reviewed_by: 't-1',
      reviewer: { full_name: 'Coach Alex', email: 'alex@x.co' },
      session_exercises: [],
    }
    const chain: any = { maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }) }
    chain.eq = vi.fn().mockReturnValue(chain)
    const select = vi.fn().mockReturnValue(chain)
    const repo = new SupabaseWorkoutSessionRepository({ from: vi.fn(() => ({ select })) } as unknown as SupabaseClient)

    const session = await repo.findById('s-1', 'u-1')
    expect(select.mock.calls[0]![0]).toContain('reviewer:profiles!workout_sessions_reviewed_by_fkey(full_name, email)')
    expect(session).toMatchObject({ trainerFeedback: 'Brace', reviewedAt: '2026-01-02T09:00:00Z', reviewedBy: 't-1', reviewerName: 'Coach Alex' })
  })

  it('reviews through the RPC and returns only the review', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { id: 's-1', title: 'Legs', started_at: 'x', trainer_feedback: 'Brace', reviewed_at: '2026-01-02T09:00:00Z', reviewed_by: 't-1' },
      error: null,
    })
    const repo = new SupabaseWorkoutSessionRepository({ rpc } as unknown as SupabaseClient)
    const review = await repo.review({ sessionId: 's-1', feedback: 'Brace', reviewed: true })
    expect(rpc).toHaveBeenCalledWith('review_client_session', { p_session_id: 's-1', p_feedback: 'Brace', p_reviewed: true })
    expect(review).toEqual({ trainerFeedback: 'Brace', reviewedAt: '2026-01-02T09:00:00Z', reviewedBy: 't-1' })
  })

  it('surfaces the RPC error', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Workout not found' } })
    const repo = new SupabaseWorkoutSessionRepository({ rpc } as unknown as SupabaseClient)
    await expect(repo.review({ sessionId: 's-1', feedback: null, reviewed: true })).rejects.toThrow('Workout not found')
  })

  it('never sends review fields when saving, even for a reviewed workout synced again', async () => {
    const upserts: Record<string, unknown>[] = []
    const chain: any = {
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: 's-1', title: 'Legs', started_at: 'x', session_exercises: [] }, error: null }),
    }
    chain.eq = vi.fn().mockReturnValue(chain)
    const from = vi.fn(() => ({
      upsert: (payload: Record<string, unknown>) => {
        upserts.push(payload)
        return Promise.resolve({ error: null })
      },
      select: vi.fn().mockReturnValue(chain),
    }))
    const repo = new SupabaseWorkoutSessionRepository({ from } as unknown as SupabaseClient)
    await repo.save({
      id: 's-1', title: 'Legs', startedAt: '2026-01-01T10:00:00Z', finishedAt: '2026-01-01T11:00:00Z', exercises: [],
      trainerFeedback: 'Brace', reviewedAt: '2026-01-02T09:00:00Z', reviewedBy: 't-1',
    })
    expect(upserts[0]).not.toHaveProperty('trainer_feedback')
    expect(upserts[0]).not.toHaveProperty('reviewed_at')
    expect(upserts[0]).not.toHaveProperty('reviewed_by')
  })
})
