import { describe, it, expect } from 'vitest'
import { createUser, exerciseIds, linkByEmail, logWorkout, ownRoutine } from './harness'
import { removeExerciseFrom, replaceExerciseIn } from '@/domain/entities/SessionExerciseEdits'

/** P29.1: what's saved is the edited workout; the routine it started from never changes. */
describe('remove and replace exercises mid-workout (P29.1)', () => {
  it('saves the edited workout with a valid superset, and leaves the routine as it was', async () => {
    const athlete = await createUser('Swapper')
    const [a, b, c, d] = await exerciseIds(athlete, 4)
    const routine = await athlete.uc.createRoutine.execute({
      name: 'Pull Day',
      planId: null,
      exercises: [
        { exerciseId: a!, orderIndex: 0, sets: 2, repsMin: 8, repsMax: 10, supersetGroup: 1 },
        { exerciseId: b!, orderIndex: 1, sets: 2, repsMin: 12, supersetGroup: 1 },
        { exerciseId: c!, orderIndex: 2, sets: 3, repsMin: 10 },
      ],
    })

    const session = athlete.uc.startSession.execute({ routine, userId: athlete.id })
    session.exercises[0]!.sets[0]!.isCompleted = true
    // Replace the first superset member, then remove the other one: the superset must dissolve
    session.exercises = replaceExerciseIn(session.exercises, a!, { id: d!, name: 'Swap' }, () => crypto.randomUUID())
    session.exercises = removeExerciseFrom(session.exercises, b!)
    for (const e of session.exercises) for (const s of e.sets) Object.assign(s, { weightKg: 50, reps: 8, isCompleted: true })
    session.finishedAt = new Date()
    const saved = await athlete.uc.finishSession.execute(session)

    const stored = await athlete.uc.getWorkoutSession.execute(saved.id!)
    expect(stored?.exercises.map((e) => [e.exerciseId, e.orderIndex, e.supersetGroup ?? null])).toEqual([
      [d, 0, null],
      [c, 1, null],
    ])
    expect(stored?.exercises[0]!.sets).toHaveLength(2)

    const [after] = (await athlete.uc.getAllRoutines.execute()).filter((r) => r.id === routine.id)
    expect(after?.exercises.map((e) => [e.exerciseId, e.supersetGroup ?? null])).toEqual([
      [a, 1],
      [b, 1],
      [c, null],
    ])
  })

  it('a coach sees the client\'s edited workout, not the routine\'s exercises', async () => {
    const coach = await createUser('SwapCoach', { trainer: true })
    const client = await createUser('SwapClient')
    await linkByEmail(coach, client)
    const [a, b] = await exerciseIds(coach, 2)
    const routine = await coach.uc.createRoutine.execute({
      name: 'Coach Day',
      userId: client.id,
      exercises: [{ exerciseId: a!, orderIndex: 0, sets: 1, repsMin: 5 }],
    })

    const session = client.uc.startSession.execute({ routine, userId: client.id })
    session.exercises = replaceExerciseIn(session.exercises, a!, { id: b!, name: 'Other' }, () => crypto.randomUUID())
    Object.assign(session.exercises[0]!.sets[0]!, { weightKg: 40, reps: 5, isCompleted: true })
    session.finishedAt = new Date()
    const saved = await client.uc.finishSession.execute(session)

    const seen = await coach.uc.getWorkoutSession.execute(saved.id!, client.id)
    expect(seen?.exercises.map((e) => e.exerciseId)).toEqual([b])
  })
})

/** P29.4: only the athlete deletes their workout; it's gone for the coach too, feedback included. */
describe('delete a logged workout (P29.4)', () => {
  it('the coach cannot delete it; the athlete can, and it disappears for both', async () => {
    const coach = await createUser('DelCoach', { trainer: true })
    const athlete = await createUser('DelAthlete')
    await linkByEmail(coach, athlete)
    const routine = await ownRoutine(athlete, 'Legs', 2)
    const doomed = await logWorkout(athlete, routine, { startedAt: new Date(Date.now() - 86_400_000) })
    const kept = await logWorkout(athlete, routine)
    await coach.uc.reviewClientSession.execute({ sessionId: doomed.id!, feedback: 'Great depth', reviewed: true })

    // The coach's direct delete matches nothing under RLS
    await coach.client.from('workout_sessions').delete().eq('id', doomed.id!)
    expect(await athlete.uc.getWorkoutSession.execute(doomed.id!)).not.toBeNull()

    await athlete.uc.deleteWorkoutSession.execute(doomed.id!)
    expect(await athlete.uc.getWorkoutSession.execute(doomed.id!)).toBeNull()
    expect((await athlete.uc.getWorkoutHistory.execute()).map((s) => s.id)).toEqual([kept.id])
    expect(await coach.uc.getWorkoutSession.execute(doomed.id!, athlete.id)).toBeNull()

    // Deleting again (a second device, a retry) is a no-op
    await expect(athlete.uc.deleteWorkoutSession.execute(doomed.id!)).resolves.toBeUndefined()
    expect(await athlete.uc.getWorkoutSession.execute(kept.id!)).not.toBeNull()
  })
})
