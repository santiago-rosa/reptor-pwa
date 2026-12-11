import { describe, it, expect } from 'vitest'
import { attempt, createUser, exerciseIds, linkByEmail, logWorkout, ownRoutine, type TestUser } from './harness'

/** A trainer linked to a client, with a coach plan holding one coach routine in the client's account. */
async function coachedClient() {
  const coach = await createUser('Coach', { trainer: true })
  const client = await createUser('Client')
  await linkByEmail(coach, client)
  const [ex1, ex2] = await exerciseIds(coach, 2)
  const plan = await coach.uc.createPlan.execute({ name: 'Coach Plan', userId: client.id })
  const routine = await coach.uc.createRoutine.execute({
    name: 'Coach Routine',
    planId: plan.id,
    userId: client.id,
    exercises: [{ exerciseId: ex1!, orderIndex: 0, sets: 4, repsMin: 6, repsMax: 8 }],
  })
  return { coach, client, plan, routine, ex2: ex2! }
}

const routineOf = (viewer: TestUser, id: string, owner: TestUser) => viewer.repos.routines.findById(id, owner.id)
const planOf = async (viewer: TestUser, id: string, owner: TestUser) =>
  (await viewer.uc.getAllPlans.execute(owner.id)).find((p) => p.id === id)

describe('coach-owned items (P18.4)', () => {
  it('the client sees coach items with the author badge', async () => {
    const { coach, client, plan, routine } = await coachedClient()

    expect(await planOf(client, plan.id, client)).toMatchObject({ userId: client.id, createdBy: coach.id, createdByName: 'Coach Tester' })
    expect(await routineOf(client, routine.id, client)).toMatchObject({ planId: plan.id, createdBy: coach.id, createdByName: 'Coach Tester' })
  })

  it("the client can't edit, rename, move or delete coach items", async () => {
    const { client, plan, routine, ex2 } = await coachedClient()
    const ownPlan = await client.uc.createPlan.execute({ name: 'My Plan' })

    expect(await attempt(() => client.uc.updatePlan.execute({ id: plan.id, name: 'Renamed' }))).not.toBeNull()
    await attempt(() => client.uc.updateRoutine.execute({ id: routine.id, name: 'Renamed' }))
    await attempt(() =>
      client.uc.updateRoutine.execute({ id: routine.id, exercises: [{ exerciseId: ex2, orderIndex: 0, sets: 1, repsMin: 1 }] })
    )
    await attempt(() => client.uc.assignRoutineToPlan.execute(routine.id, ownPlan.id))
    await attempt(() => client.uc.assignRoutineToPlan.execute(routine.id, null))
    await attempt(() => client.uc.deleteRoutine.execute(routine.id))
    await attempt(() => client.uc.deletePlan.execute(plan.id))

    expect(await planOf(client, plan.id, client)).toMatchObject({ name: 'Coach Plan' })
    expect(await routineOf(client, routine.id, client)).toMatchObject({
      name: 'Coach Routine',
      planId: plan.id,
      exercises: [{ sets: 4, repsMin: 6, repsMax: 8 }],
    })
  })

  it("the client can't file their own routine into a coach plan", async () => {
    const { client, plan } = await coachedClient()
    const mine = await ownRoutine(client, 'Mine', 1)

    expect((await attempt(() => client.uc.assignRoutineToPlan.execute(mine.id, plan.id)))?.message).toMatch(/plan must belong/)
    expect(await attempt(() => ownRoutine(client, 'Filed', 1, plan.id))).not.toBeNull()
    expect((await routineOf(client, mine.id, client))?.planId).toBeNull()
  })

  it('the coach edits and deletes only what they authored', async () => {
    const { coach, client, plan, routine, ex2 } = await coachedClient()

    await coach.uc.updatePlan.execute({ id: plan.id, name: 'Coach Plan v2', targetUserId: client.id })
    await coach.uc.updateRoutine.execute({
      id: routine.id,
      targetUserId: client.id,
      exercises: [{ exerciseId: ex2, orderIndex: 0, sets: 2, repsMin: 12, repsMax: null }],
    })
    expect(await planOf(client, plan.id, client)).toMatchObject({ name: 'Coach Plan v2' })
    expect((await routineOf(client, routine.id, client))?.exercises).toMatchObject([{ exerciseId: ex2, sets: 2, repsMin: 12 }])

    // The client's own items are read-only to the coach
    const clientPlan = await client.uc.createPlan.execute({ name: 'Client Plan' })
    const clientRoutine = await ownRoutine(client, 'Client Routine', 1, clientPlan.id)
    expect(await planOf(coach, clientPlan.id, client)).toBeDefined()
    expect(await attempt(() => coach.uc.updatePlan.execute({ id: clientPlan.id, name: 'X', targetUserId: client.id }))).not.toBeNull()
    await attempt(() => coach.uc.updateRoutine.execute({ id: clientRoutine.id, name: 'X', targetUserId: client.id }))
    await attempt(() => coach.uc.deleteRoutine.execute(clientRoutine.id, client.id))
    await attempt(() => coach.uc.deletePlan.execute(clientPlan.id, client.id))
    expect(await planOf(client, clientPlan.id, client)).toMatchObject({ name: 'Client Plan' })
    expect(await routineOf(client, clientRoutine.id, client)).toMatchObject({ name: 'Client Routine' })

    await coach.uc.deleteRoutine.execute(routine.id, client.id)
    await coach.uc.deletePlan.execute(plan.id, client.id)
    expect((await client.uc.getAllPlans.execute()).map((p) => p.name)).toEqual(['Client Plan'])
  })

  it("a co-coach can't see or change the other coach's items (P30.1)", async () => {
    const { coach, client, plan, routine } = await coachedClient()
    const coCoach = await createUser('CoCoach', { trainer: true })
    await linkByEmail(coCoach, client)
    const clientPlan = await client.uc.createPlan.execute({ name: 'Client Plan' })
    const coPlan = await coCoach.uc.createPlan.execute({ name: 'CoCoach Plan', userId: client.id })

    // Hidden through the API, not just the UI
    expect(await planOf(coCoach, plan.id, client)).toBeUndefined()
    expect(await routineOf(coCoach, routine.id, client)).toBeNull()
    expect((await coCoach.uc.getAllPlans.execute(client.id)).map((p) => p.id).sort()).toEqual([clientPlan.id, coPlan.id].sort())
    expect((await coCoach.uc.getAllRoutines.execute(client.id)).map((r) => r.id)).not.toContain(routine.id)

    await attempt(() => coCoach.uc.updatePlan.execute({ id: plan.id, name: 'X', targetUserId: client.id }))
    await attempt(() => coCoach.uc.updateRoutine.execute({ id: routine.id, name: 'X', targetUserId: client.id }))
    await attempt(() => coCoach.uc.deleteRoutine.execute(routine.id, client.id))
    await attempt(() => coCoach.uc.deletePlan.execute(plan.id, client.id))
    expect(await planOf(client, plan.id, client)).toMatchObject({ name: 'Coach Plan' })
    expect(await routineOf(client, routine.id, client)).toMatchObject({ name: 'Coach Routine' })

    // The client still sees every coach's plans, and the first coach doesn't see the co-coach's
    expect((await client.uc.getAllPlans.execute()).map((p) => p.name).sort()).toEqual(['Client Plan', 'CoCoach Plan', 'Coach Plan'])
    expect((await coach.uc.getAllPlans.execute(client.id)).map((p) => p.name).sort()).toEqual(['Client Plan', 'Coach Plan'])
  })

  it("a workout logged from another coach's routine stays visible to every coach (P18.4, P30.1)", async () => {
    const { client, routine } = await coachedClient()
    const coCoach = await createUser('CoCoach', { trainer: true })
    await linkByEmail(coCoach, client)
    const saved = await logWorkout(client, (await routineOf(client, routine.id, client))!)

    const coView = await coCoach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect(coView).toMatchObject({ id: saved.id, routineId: routine.id })
    expect(coView!.exercises).toHaveLength(1)
    expect(coView!.exercises[0]!.exerciseName).toBeTruthy()
  })
})
