import { describe, it, expect } from 'vitest'
import { buildStatusExport, statusExportFileName, type StatusExportInput } from '../BuildStatusExport'
import type { SessionSet, WorkoutSession } from '../../entities/WorkoutSession'

const now = new Date(2026, 11, 29, 12)
const daysAgo = (days: number, hour = 18) => new Date(2026, 11, 29 - days, hour)
const set = (weightKg: number, reps: number, extra: Partial<SessionSet> = {}): SessionSet => ({
  setNumber: 1, weightKg, reps, isCompleted: true, ...extra,
})
const workout = (id: string, days: number, sets: SessionSet[], extra: Partial<WorkoutSession> = {}): WorkoutSession => ({
  id: `session-id-${id}`,
  title: 'Day A',
  routineId: 'routine-id-a',
  userId: 'athlete-id',
  startedAt: daysAgo(days),
  finishedAt: new Date(daysAgo(days).getTime() + 50 * 60_000),
  exercises: [{ exerciseId: 'ex-squat', exerciseName: 'Squat', exerciseNameEs: 'Sentadilla', orderIndex: 0, sets }],
  ...extra,
})

const input = (extra: Partial<StatusExportInput> = {}): StatusExportInput => ({
  athleteName: 'Ana Pérez',
  plans: [{ id: 'plan-id-1', name: 'Strength', userId: 'athlete-id', createdBy: 'coach-id', createdByName: 'Coach Carla' }],
  routines: [
    {
      id: 'routine-id-a', name: 'Day A', planId: 'plan-id-1', userId: 'athlete-id', createdBy: 'coach-id', createdByName: 'Coach Carla',
      exercises: [
        { exerciseId: 'ex-plank', exerciseName: 'Plank', orderIndex: 1, sets: 3, repsMin: 1, targetSeconds: 45, supersetGroup: 1 },
        { exerciseId: 'ex-squat', exerciseName: 'Squat', orderIndex: 0, sets: 4, repsMin: 5, repsMax: 8, notes: 'Slow down' },
      ],
    },
    { id: 'routine-id-b', name: 'Mobility', planId: null, userId: 'athlete-id', createdBy: 'athlete-id', exercises: [] },
  ],
  sessions: [],
  period: '12w',
  exerciseName: (ex) => ex.exerciseName ?? 'Exercise',
  now,
  ...extra,
})

describe('buildStatusExport (P43.1)', () => {
  it('describes the plans with the import field names, and says who wrote them', () => {
    const file = buildStatusExport(input({ sessions: [workout('old', 200, [set(60, 5)]), workout('new', 3, [set(80, 5)])] }))
    expect(file.plans).toEqual([
      {
        name: 'Strength',
        writtenBy: 'coach',
        routines: [
          {
            name: 'Day A', writtenBy: 'coach', lastDone: '2026-12-26', timesDoneInPeriod: 1,
            exercises: [
              { exerciseName: 'Squat', sets: 4, repsMin: 5, repsMax: 8, notes: 'Slow down' },
              { exerciseName: 'Plank', sets: 3, durationSeconds: 45, superset: '1' },
            ],
          },
        ],
      },
    ])
    expect(file.routinesWithoutPlan).toEqual([{ name: 'Mobility', writtenBy: 'athlete', timesDoneInPeriod: 0, exercises: [] }])
  })

  it('compares first, latest and best, without warm-ups, skipped sets or unfinished workouts', () => {
    const file = buildStatusExport(
      input({
        sessions: [
          workout('2', 7, [set(100, 3), set(100, 4), set(140, 1, { isCompleted: false })]),
          workout('1', 14, [set(150, 5, { setType: 'warmup' }), set(80, 5)]),
          workout('3', 1, [set(90, 6)]),
          workout('open', 0, [set(200, 1)], { finishedAt: null }),
        ],
      })
    )
    expect(file.progress).toEqual([
      {
        exerciseName: 'Squat',
        timesDone: 3,
        first: { date: '2026-12-15', maxWeightKg: 80, repsAtMaxWeight: 5, volumeKg: 400 },
        latest: { date: '2026-12-28', maxWeightKg: 90, repsAtMaxWeight: 6, volumeKg: 540 },
        best: { date: '2026-12-22', maxWeightKg: 100, repsAtMaxWeight: 4, volumeKg: 700 },
      },
    ])
    expect(file.activity).toMatchObject({ lastWorkout: '2026-12-28', workoutsInPeriod: 3, volumeKgInPeriod: 1640 })
    expect(file.workouts.map((w) => w.date)).toEqual(['2026-12-28', '2026-12-22', '2026-12-15'])
    expect(file.workouts[1]!.exercises[0]).toMatchObject({ setsSkipped: 1, sets: [{ weightKg: 100, reps: 3 }, { weightKg: 100, reps: 4 }] })
  })

  it('ranks bodyweight work by reps and timed work by seconds', () => {
    const reps = buildStatusExport(input({ sessions: [workout('1', 5, [set(0, 12)]), workout('2', 2, [set(0, 9)])] }))
    expect(reps.progress[0]!.best.repsAtMaxWeight).toBe(12)
    const timed = buildStatusExport(
      input({ sessions: [workout('1', 5, [set(0, 0, { durationSeconds: 60 })]), workout('2', 2, [set(0, 0, { durationSeconds: 40 })])] })
    )
    expect(timed.progress[0]!.best).toEqual({ date: '2026-12-24', maxWeightKg: 0, volumeKg: 0, longestSeconds: 60 })
  })

  it('applies the period to workouts, not to plans', () => {
    const sessions = [workout('a', 3, [set(80, 5)]), workout('b', 40, [set(70, 5)]), workout('c', 200, [set(60, 5)])]
    const count = (period: StatusExportInput['period']) => buildStatusExport(input({ sessions, period }))
    expect(count('4w').workouts).toHaveLength(1)
    expect(count('12w').workouts).toHaveLength(2)
    expect(count('all').workouts).toHaveLength(3)
    expect(count('4w').plans).toHaveLength(1)
  })

  it('averages a new athlete over the weeks they have trained', () => {
    const sessions = [14, 10, 7, 3].map((d) => workout(String(d), d, [set(80, 5)], { startedAt: daysAgo(d, 12), finishedAt: daysAgo(d, 13) }))
    expect(buildStatusExport(input({ sessions })).activity.workoutsPerWeek).toBe(2)
  })

  it('works with nothing to export', () => {
    const file = buildStatusExport(input({ plans: [], routines: [], sessions: [], period: 'all', athleteName: null }))
    expect(file).toMatchObject({ athlete: {}, plans: [], routinesWithoutPlan: [], progress: [], workouts: [], period: { from: null } })
    expect(file.activity).toEqual({ workoutsInPeriod: 0, workoutsPerWeek: 0, volumeKgInPeriod: 0 })
  })

  it("never contains ids or a coach's name", () => {
    const text = JSON.stringify(
      buildStatusExport(input({ sessions: [workout('1', 2, [set(80, 5, { id: 'set-id-1' })], { reviewedBy: 'coach-id', reviewerName: 'Coach Carla', trainerFeedback: 'Good depth' })] }))
    )
    expect(text).toContain('Good depth')
    expect(text).not.toMatch(/Carla|athlete-id|coach-id|plan-id|routine-id|session-id|set-id|ex-squat/)
  })

  it('names the file in plain ASCII', () => {
    expect(statusExportFileName('Ana Pérez', now)).toBe('reptor-ana-perez-2026-12-29.json')
    expect(statusExportFileName(null, now)).toBe('reptor-status-2026-12-29.json')
  })
})
