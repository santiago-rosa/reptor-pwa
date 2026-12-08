import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, logWorkout, type TestUser } from './harness'
import { getExerciseProgressData, getLoggedExercises } from '@/presentation/utils/exerciseProgress'
import { pickableExercises } from '@/presentation/utils/pickableExercises'

/**
 * P23.1 (access rules) and P23.2 (create and use): custom exercises through the real use cases
 * and repository mapping (catalog list, routine and session embeds, progress data).
 */
const createExercise = (owner: TestUser, name: string) =>
  owner.uc.createExercise.execute({ name, muscleGroup: 'shoulders', equipment: 'barbell' })

const listed = async (viewer: TestUser, id: string) => (await viewer.uc.getAllExercises.execute()).some((e) => e.id === id)

describe('custom exercises (P23.1, P23.2)', () => {
  it("a coach's exercise reaches the client's routine, history and progress, which keep its name after the unlink", async () => {
    const coach = await createUser('ExCoach', { trainer: true })
    const client = await createUser('ExClient')
    const stranger = await createUser('ExStranger')
    const link = await linkByEmail(coach, client)

    const exercise = await createExercise(coach, '  Landmine   Press ')
    expect(exercise).toMatchObject({
      name: 'Landmine Press',
      createdBy: coach.id,
      archivedAt: null,
      muscleGroups: ['shoulders', 'Hombros / Shoulders'],
    })
    expect(await attempt(() => createExercise(coach, 'landmine press'))).toMatchObject({
      message: 'You already have an exercise called "landmine press"',
    })

    // The coach's picker for this client offers it; the client can read it; strangers can't
    const coachList = await coach.uc.getAllExercises.execute()
    expect(pickableExercises(coachList, coach.id, { kind: 'client', clientId: client.id }).some((e) => e.id === exercise.id)).toBe(true)
    expect(await listed(client, exercise.id)).toBe(true)
    expect(await listed(stranger, exercise.id)).toBe(false)

    const routine = await coach.uc.createRoutine.execute({
      name: 'Coach Day',
      planId: null,
      userId: client.id,
      exercises: [{ exerciseId: exercise.id, orderIndex: 0, sets: 3, repsMin: 8, repsMax: 10 }],
    })
    const seen = (await client.uc.getAllRoutines.execute()).find((r) => r.id === routine.id)
    expect(seen?.exercises[0]?.exerciseName).toBe('Landmine Press')

    const workout = await logWorkout(client, seen!, { weightKg: 40, reps: 10 })
    expect((await client.uc.getWorkoutSession.execute(workout.id))?.exercises[0]?.exerciseName).toBe('Landmine Press')

    // Progress (the athlete's and the coach's client view share these utilities)
    const history = await client.uc.getWorkoutHistory.execute()
    expect(getLoggedExercises(history)).toContainEqual({ id: exercise.id, name: 'Landmine Press' })
    expect(getExerciseProgressData(history, exercise.id)).toEqual([expect.objectContaining({ maxWeight: 40, totalVolume: 1200 })])

    // The coach archives it (there is no delete); it keeps working everywhere
    const archived = await coach.client.from('exercises').update({ archived_at: new Date().toISOString() }).eq('id', exercise.id).select('id')
    expect(archived.data).toHaveLength(1)
    expect((await coach.client.from('exercises').delete().eq('id', exercise.id)).error?.code).toBe('42501')

    await client.uc.archiveLink.execute(link.id)

    // The ex-client keeps reading it only because their own workout uses it; history (both sides) names it
    expect(await listed(client, exercise.id)).toBe(true)
    const after = await client.uc.getWorkoutHistory.execute()
    expect(after.find((s) => s.id === workout.id)?.exercises[0]?.exerciseName).toBe('Landmine Press')
    expect((await coach.uc.getWorkoutSession.execute(workout.id, client.id))?.exercises[0]?.exerciseName).toBe('Landmine Press')
  })

  it("strangers can neither read nor use someone else's exercise, even with its id", async () => {
    const owner = await createUser('ExOwner')
    const stranger = await createUser('ExSnoop')
    const { id: exerciseId } = await createExercise(owner, 'Secret Curl')

    expect(await listed(stranger, exerciseId)).toBe(false)
    const tried = await stranger.client.from('exercises').update({ name: 'Mine' }).eq('id', exerciseId).select('id')
    expect(tried.data).toEqual([])

    const error = await attempt(() =>
      stranger.uc.createRoutine.execute({ name: 'Snoop Day', planId: null, exercises: [{ exerciseId, orderIndex: 0, sets: 3, repsMin: 8 }] })
    )
    expect(error?.message).toMatch(/Exercise not found/)
    expect(await listed(stranger, exerciseId)).toBe(false)
  })
})
