import { describe, it, expect } from 'vitest'
import { createUser, exerciseIds, linkByEmail } from './harness'
import { workingVolume } from '@/domain/entities/WorkoutSession'
import { updateSetIn } from '@/domain/entities/SessionSets'
import { getExerciseProgressData } from '@/presentation/utils/exerciseProgress'

/**
 * P27.3: a timed routine exercise end to end through the real use cases and repository mapping.
 * A coach writes it, the client runs it, history and the coach show the seconds, and an edit
 * changes them. Timed sets never add volume (app or client stats).
 */
describe('timed sets (P27.3)', () => {
  it('a coach writes a timed exercise, the client logs its seconds, and both see them; volume ignores them', async () => {
    const coach = await createUser('TimedCoach', { trainer: true })
    const client = await createUser('TimedClient')
    await linkByEmail(coach, client)
    const [squat, plank] = await exerciseIds(coach, 2)

    // The builder sends a timed target; the use case writes the placeholder reps
    const routine = await coach.uc.createRoutine.execute({
      name: 'Legs + core',
      userId: client.id,
      exercises: [
        { exerciseId: squat!, orderIndex: 0, sets: 1, repsMin: 5 },
        { exerciseId: plank!, orderIndex: 1, sets: 2, repsMin: 12, repsMax: 15, targetSeconds: 45 },
      ],
    })
    const seen = (await client.uc.getAllRoutines.execute()).find((r) => r.id === routine.id)!
    expect(seen.exercises.map((e) => [e.repsMin, e.repsMax ?? null, e.targetSeconds ?? null])).toEqual([
      [5, null, null],
      [1, null, 45],
    ])

    // The client starts it: plank sets start at 45 s; they hold 50 s and 40 s with a 10 kg plate
    const session = client.uc.startSession.execute({ routine: seen, userId: client.id })
    expect(session.exercises[1]?.sets.map((s) => s.durationSeconds)).toEqual([45, 45])
    let exercises = updateSetIn(session.exercises, squat!, 1, { weightKg: 100, reps: 5 })
    exercises = updateSetIn(exercises, plank!, 1, { weightKg: 10, durationSeconds: 50 })
    exercises = updateSetIn(exercises, plank!, 2, { weightKg: 10, durationSeconds: 40 })
    exercises = exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, isCompleted: true })) }))
    const saved = await client.uc.finishSession.execute({ ...session, exercises, finishedAt: new Date() })

    const plankSets = saved.exercises.find((e) => e.exerciseId === plank)!.sets
    expect(plankSets.map((s) => [s.weightKg, s.reps, s.durationSeconds])).toEqual([
      [10, 0, 50],
      [10, 0, 40],
    ])
    expect(saved.exercises.find((e) => e.exerciseId === squat)!.sets[0]).not.toHaveProperty('durationSeconds')

    // The coach sees the seconds; only the squat counts toward volume, in the app and in client stats
    const asCoach = await coach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect(asCoach?.exercises[1]?.sets.map((s) => s.durationSeconds)).toEqual([50, 40])
    expect(asCoach!.exercises.reduce((sum, ex) => sum + workingVolume(ex.sets), 0)).toBe(500)
    const [stats] = await coach.uc.getClientStats.execute()
    expect(stats?.volumeLast7Days).toBe(500)
    expect(getExerciseProgressData(await client.uc.getWorkoutHistory.execute(), plank!)[0]).toMatchObject({ maxDuration: 50, totalVolume: 0 })

    // Editing the finished workout changes the seconds and keeps the set timed
    const edited = await client.uc.editFinishedSession.execute({
      ...saved,
      exercises: updateSetIn(saved.exercises, plank!, 2, { durationSeconds: 55 }),
    })
    expect(edited.exercises[1]?.sets.map((s) => s.durationSeconds)).toEqual([50, 55])
  })

  it('a workout synced by an app from before P27.3 (no seconds) still saves as reps sets', async () => {
    const athlete = await createUser('OldApp')
    const [id] = await exerciseIds(athlete, 1)
    const routine = await athlete.uc.createRoutine.execute({ name: 'Old', exercises: [{ exerciseId: id!, orderIndex: 0, sets: 1, repsMin: 8 }] })
    const session = athlete.uc.startSession.execute({ routine, userId: athlete.id })
    session.exercises[0]!.sets[0]!.isCompleted = true
    session.exercises[0]!.sets[0]!.weightKg = 40
    // What an older cached app queues: no durationSeconds anywhere
    const saved = await athlete.uc.finishSession.execute({ ...session, finishedAt: new Date() })
    expect(saved.exercises[0]?.sets[0]).toMatchObject({ weightKg: 40, reps: 8 })
    expect(saved.exercises[0]?.sets[0]).not.toHaveProperty('durationSeconds')
  })
})
