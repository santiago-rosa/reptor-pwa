import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, logWorkout, ownRoutine } from './harness'

const HOUR = 3_600_000

describe('client workout monitoring (P19.2)', () => {
  it("a coach opens any of the client's sessions with every set; a stranger can't", async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    const stranger = await createUser('Stranger')
    await linkByEmail(coach, client)

    const routine = await ownRoutine(client, 'Legs', 2)
    const older = await logWorkout(client, routine, { startedAt: new Date(Date.now() - 48 * HOUR), weightKg: 80 })
    const newer = await logWorkout(client, routine, { weightKg: 90, reps: 6, rpe: 9 })

    // History: newest first, as the History tab lists it
    expect((await coach.uc.getWorkoutHistory.execute(client.id)).map((s) => s.id)).toEqual([newer.id, older.id])

    // Detail: the same use case the trainer session page uses, targeting the client
    const detail = await coach.uc.getWorkoutSession.execute(newer.id, client.id)
    expect(detail).toMatchObject({ id: newer.id, title: 'Legs', userId: client.id })
    expect(detail!.exercises).toHaveLength(2)
    expect(detail!.exercises[0]!.exerciseName).toBeTruthy()
    expect(detail!.exercises[0]!.sets).toHaveLength(3)
    expect(detail!.exercises[0]!.sets[0]).toMatchObject({ setNumber: 1, weightKg: 90, reps: 6, rpe: 9, isCompleted: true })

    expect(await stranger.uc.getWorkoutSession.execute(newer.id, client.id)).toBeNull()
  })

  it('roster stats: last workout, weekly workouts and volume match what the client logged (P19.3)', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Legs', 2) // 2 exercises × 3 sets
    await logWorkout(client, routine, { startedAt: new Date(Date.now() - 10 * 24 * HOUR), weightKg: 500 }) // outside the week
    const recent = await logWorkout(client, routine, { startedAt: new Date(Date.now() - 24 * HOUR), weightKg: 50, reps: 10 })

    const [stats] = await coach.uc.getClientStats.execute()
    expect(stats).toMatchObject({ clientId: client.id, workoutsLast7Days: 1, volumeLast7Days: 2 * 3 * 50 * 10, plansCount: 0 })
    expect(new Date(stats!.lastWorkoutAt as string).getTime()).toBe(new Date(recent.startedAt).getTime())
  })

  it('an archived coach opens sessions from before the unlink, not after', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    const link = await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Upper', 1)
    const before = await logWorkout(client, routine, { startedAt: new Date(Date.now() - 2 * HOUR) })

    const archived = await client.uc.archiveLink.execute(link.id)
    const after = await logWorkout(client, routine, { startedAt: new Date(new Date(archived.endedAt as string).getTime() + 60_000) })

    expect((await coach.uc.getWorkoutSession.execute(before.id, client.id))?.id).toBe(before.id)
    expect(await coach.uc.getWorkoutSession.execute(after.id, client.id)).toBeNull()
  })
})
