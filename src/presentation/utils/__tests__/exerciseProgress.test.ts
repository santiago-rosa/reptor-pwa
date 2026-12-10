import { describe, it, expect } from 'vitest'
import { getLoggedExercises, getExerciseProgressData } from '../exerciseProgress'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

describe('exerciseProgress', () => {
  it('leaves warm-up sets out of max weight and volume (P24.1)', () => {
    const squat = (id: string, startedAt: string, sets: WorkoutSession['exercises'][number]['sets']): WorkoutSession => ({
      id, title: 'Legs', startedAt, finishedAt: startedAt,
      exercises: [{ exerciseId: 'ex-squat', exerciseName: 'Squat', orderIndex: 0, sets }],
    })
    const sessions = [
      squat('s-1', '2026-11-10T10:00:00Z', [
        { setNumber: 1, weightKg: 120, reps: 3, isCompleted: true, setType: 'warmup' },
        { setNumber: 2, weightKg: 100, reps: 5, isCompleted: true },
        { setNumber: 3, weightKg: 80, reps: 8, isCompleted: true, setType: 'drop' },
      ]),
      // Only warm-ups: no progress point, and the exercise isn't listed for it
      squat('s-2', '2026-11-12T10:00:00Z', [{ setNumber: 1, weightKg: 60, reps: 10, isCompleted: true, setType: 'warmup' }]),
    ]
    expect(getExerciseProgressData(sessions, 'ex-squat')).toEqual([
      { date: '2026-11-10T10:00:00Z', maxWeight: 100, totalVolume: 100 * 5 + 80 * 8, maxDuration: 0 },
    ])
    expect(getLoggedExercises([sessions[1]!])).toEqual([])
  })

  const benchOlder: WorkoutSession = {
    id: 's-old',
    title: 'Older Push',
    startedAt: '2026-11-10T10:00:00Z',
    finishedAt: '2026-11-10T11:00:00Z',
    exercises: [
      {
        id: 'se-old',
        exerciseId: 'ex-bench',
        exerciseName: 'Bench Press',
        orderIndex: 0,
        sets: [
          { setNumber: 1, weightKg: 70, reps: 8, isCompleted: true },
          { setNumber: 2, weightKg: 75, reps: 6, isCompleted: true },
          { setNumber: 3, weightKg: 80, reps: 4, isCompleted: false },
        ],
      },
    ],
  }

  const benchNewer: WorkoutSession = {
    id: 's-new',
    title: 'Newer Push',
    startedAt: '2026-11-18T10:00:00Z',
    finishedAt: '2026-11-18T11:00:00Z',
    exercises: [
      {
        id: 'se-new',
        exerciseId: 'ex-bench',
        exerciseName: 'Bench Press',
        orderIndex: 0,
        sets: [
          { setNumber: 1, weightKg: 85, reps: 5, isCompleted: true },
          { setNumber: 2, weightKg: 85, reps: 5, isCompleted: true },
        ],
      },
      {
        id: 'se-squat',
        exerciseId: 'ex-squat',
        exerciseName: 'Back Squat',
        orderIndex: 1,
        sets: [{ setNumber: 1, weightKg: 100, reps: 5, isCompleted: true }],
      },
    ],
  }

  const unfinishedSession: WorkoutSession = {
    id: 's-unfinished',
    title: 'Unfinished',
    startedAt: '2026-11-20T10:00:00Z',
    finishedAt: null,
    exercises: [
      {
        id: 'se-unf',
        exerciseId: 'ex-deadlift',
        exerciseName: 'Deadlift',
        orderIndex: 0,
        sets: [{ setNumber: 1, weightKg: 150, reps: 3, isCompleted: true }],
      },
    ],
  }

  const noCompletedSetsSession: WorkoutSession = {
    id: 's-skipped',
    title: 'All Skipped',
    startedAt: '2026-11-05T10:00:00Z',
    finishedAt: '2026-11-05T10:30:00Z',
    exercises: [
      {
        id: 'se-skip',
        exerciseId: 'ex-ohp',
        exerciseName: 'Overhead Press',
        orderIndex: 0,
        sets: [{ setNumber: 1, weightKg: 40, reps: 8, isCompleted: false }],
      },
    ],
  }

  describe('getLoggedExercises', () => {
    it('returns unique exercises with at least one completed set, sorted by name', () => {
      const result = getLoggedExercises([benchOlder, benchNewer, unfinishedSession, noCompletedSetsSession])

      expect(result).toEqual([
        { id: 'ex-squat', name: 'Back Squat' },
        { id: 'ex-bench', name: 'Bench Press' },
      ])
    })

    it('excludes exercises from unfinished sessions', () => {
      const result = getLoggedExercises([unfinishedSession])
      expect(result).toEqual([])
    })

    it('excludes exercises where every set was skipped', () => {
      const result = getLoggedExercises([noCompletedSetsSession])
      expect(result).toEqual([])
    })

    it('returns an empty list for no sessions', () => {
      expect(getLoggedExercises([])).toEqual([])
    })
  })

  describe('getExerciseProgressData', () => {
    it('computes max weight and total volume per session, sorted oldest-first', () => {
      const result = getExerciseProgressData([benchNewer, benchOlder], 'ex-bench')

      expect(result).toEqual([
        { date: '2026-11-10T10:00:00Z', maxWeight: 75, totalVolume: 70 * 8 + 75 * 6, maxDuration: 0 },
        { date: '2026-11-18T10:00:00Z', maxWeight: 85, totalVolume: 85 * 5 + 85 * 5, maxDuration: 0 },
      ])
    })

    it('ignores skipped sets when computing max weight and volume', () => {
      const result = getExerciseProgressData([benchOlder], 'ex-bench')
      // weightKg: 80 reps: 4 was skipped and must not count
      expect(result[0]?.maxWeight).toBe(75)
    })

    it('excludes unfinished sessions', () => {
      const result = getExerciseProgressData([unfinishedSession], 'ex-deadlift')
      expect(result).toEqual([])
    })

    it('returns an empty list when the exercise was never logged', () => {
      const result = getExerciseProgressData([benchOlder, benchNewer], 'ex-unknown')
      expect(result).toEqual([])
    })
  })
})
