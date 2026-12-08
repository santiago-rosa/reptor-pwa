import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, logWorkout, type TestUser } from './harness'

/**
 * P23.1: custom exercises at the database level. There is no create use case until P23.2, so the
 * exercise is inserted with the user's raw client; everything after that goes through the app's
 * use cases and repository mapping (catalog list, routine and session embeds).
 */
async function createExercise(owner: TestUser, name: string): Promise<string> {
  const { data, error } = await owner.client
    .from('exercises')
    .insert({ name, muscle_groups: ['chest'], equipment: 'machine', category: 'strength' })
    .select('id, created_by')
    .single()
  if (error) throw new Error(error.message)
  expect(data.created_by).toBe(owner.id)
  return data.id as string
}

const listed = async (viewer: TestUser, id: string) => (await viewer.uc.getAllExercises.execute()).some((e) => e.id === id)

describe('custom exercises (P23.1)', () => {
  it("a coach's exercise reaches the client's routine and history, which keep its name after the unlink", async () => {
    const coach = await createUser('ExCoach', { trainer: true })
    const client = await createUser('ExClient')
    const stranger = await createUser('ExStranger')
    const link = await linkByEmail(coach, client)
    const exerciseId = await createExercise(coach, 'Landmine Press')

    expect(await listed(client, exerciseId)).toBe(true)
    expect(await listed(stranger, exerciseId)).toBe(false)

    const routine = await coach.uc.createRoutine.execute({
      name: 'Coach Day',
      planId: null,
      userId: client.id,
      exercises: [{ exerciseId, orderIndex: 0, sets: 3, repsMin: 8, repsMax: 10 }],
    })
    const seen = (await client.uc.getAllRoutines.execute()).find((r) => r.id === routine.id)
    expect(seen?.exercises[0]?.exerciseName).toBe('Landmine Press')

    const workout = await logWorkout(client, seen!)
    expect((await client.uc.getWorkoutSession.execute(workout.id))?.exercises[0]?.exerciseName).toBe('Landmine Press')

    // The coach archives it (there is no delete); it keeps working everywhere
    const archived = await coach.client.from('exercises').update({ archived_at: new Date().toISOString() }).eq('id', exerciseId).select('id')
    expect(archived.data).toHaveLength(1)
    expect((await coach.client.from('exercises').delete().eq('id', exerciseId)).error?.code).toBe('42501')

    await client.uc.archiveLink.execute(link.id)

    // The ex-client keeps reading it only because their own workout uses it; history (both sides) names it
    expect(await listed(client, exerciseId)).toBe(true)
    const history = await client.uc.getWorkoutHistory.execute()
    expect(history.find((s) => s.id === workout.id)?.exercises[0]?.exerciseName).toBe('Landmine Press')
    expect((await coach.uc.getWorkoutSession.execute(workout.id, client.id))?.exercises[0]?.exerciseName).toBe('Landmine Press')
  })

  it("strangers can neither read nor use someone else's exercise, even with its id", async () => {
    const owner = await createUser('ExOwner')
    const stranger = await createUser('ExSnoop')
    const exerciseId = await createExercise(owner, 'Secret Curl')

    expect(await listed(stranger, exerciseId)).toBe(false)
    const tried = await stranger.client.from('exercises').update({ name: 'Mine' }).eq('id', exerciseId).select('id')
    expect(tried.data).toEqual([])

    const error = await stranger.uc.createRoutine
      .execute({ name: 'Snoop Day', planId: null, exercises: [{ exerciseId, orderIndex: 0, sets: 3, repsMin: 8 }] })
      .then(() => null, (err: Error) => err)
    expect(error?.message).toMatch(/Exercise not found/)
    expect(await listed(stranger, exerciseId)).toBe(false)
  })
})
