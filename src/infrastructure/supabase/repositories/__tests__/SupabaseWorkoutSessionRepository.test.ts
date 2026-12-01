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
          exercises: { name: 'Squat' },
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
    expect(result[0]!.exercises[0]!.sets[0]!.weightKg).toBe(100)
    expect(result[0]!.exercises[0]!.sets[0]!.rpe).toBe(8)
    expect(result[0]!.exercises[0]!.sets[0]!.isCompleted).toBe(true)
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

  it('rolls back session header if saving session_exercises fails', async () => {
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
          sets: [],
        },
      ],
    }

    const mockDeleteChain: any = {}
    mockDeleteChain.eq = vi.fn().mockResolvedValue({ error: null })
    const mockFrom = vi.fn((table: string) => {
      if (table === 'workout_sessions') {
        return {
          upsert: vi.fn().mockResolvedValue({ error: null }),
          delete: vi.fn().mockReturnValue(mockDeleteChain),
        }
      }
      if (table === 'session_exercises') {
        return {
          upsert: vi.fn().mockResolvedValue({ error: { message: 'Column not found' } }),
        }
      }
      return {}
    })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabaseWorkoutSessionRepository(mockClient)

    await expect(repo.save(sessionToSave)).rejects.toThrow('Failed to save session exercises: Column not found')
    expect(mockFrom).toHaveBeenCalledWith('workout_sessions')
    expect(mockDeleteChain.eq).toHaveBeenCalledWith('id', 'session-fail')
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
