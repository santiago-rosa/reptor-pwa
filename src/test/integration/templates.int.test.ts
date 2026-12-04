import { describe, it, expect } from 'vitest'
import { attempt, createUser, exerciseIds, linkByEmail, type TestUser } from './harness'

/** A trainer with a template plan (one routine inside) and a loose template routine. */
async function trainerWithTemplates() {
  const trainer = await createUser('Coach', { trainer: true })
  const [ex1, ex2] = await exerciseIds(trainer, 2)
  const plan = await trainer.uc.createPlan.execute({ name: 'Template Plan', isTemplate: true })
  const inPlan = await trainer.uc.createRoutine.execute({
    name: 'Template Day A',
    planId: plan.id,
    isTemplate: true,
    exercises: [
      { exerciseId: ex1!, orderIndex: 0, sets: 3, repsMin: 8, repsMax: 10 },
      { exerciseId: ex2!, orderIndex: 1, sets: 2, repsMin: 12, repsMax: null },
    ],
  })
  const loose = await trainer.uc.createRoutine.execute({
    name: 'Template Finisher',
    isTemplate: true,
    exercises: [{ exerciseId: ex2!, orderIndex: 0, sets: 1, repsMin: 20, repsMax: null }],
  })
  return { trainer, plan, inPlan, loose, ex1: ex1! }
}

const clientRoutines = (viewer: TestUser, client: TestUser) => viewer.uc.getAllRoutines.execute(client.id)

describe('templates (P18.2)', () => {
  it('templates live apart from the trainer library', async () => {
    const { trainer, plan, inPlan, loose } = await trainerWithTemplates()

    const library = await trainer.uc.getTemplates.execute()
    expect(library.plans.map((p) => p.id)).toEqual([plan.id])
    expect(library.routines.map((r) => r.id).sort()).toEqual([inPlan.id, loose.id].sort())
    expect(library.routines.every((r) => r.isTemplate)).toBe(true)

    expect(await trainer.uc.getAllPlans.execute()).toEqual([])
    expect(await trainer.uc.getAllRoutines.execute()).toEqual([])

    // A template can't be turned into a library item (or back)
    const flip = await trainer.client.from('plans').update({ is_template: false }).eq('id', plan.id)
    expect(flip.error).not.toBeNull()
  })

  it('clones a plan to several clients as independent copies', async () => {
    const { trainer, plan, inPlan, ex1 } = await trainerWithTemplates()
    const a = await createUser('ClientA')
    const b = await createUser('ClientB')
    await linkByEmail(trainer, a)
    await linkByEmail(trainer, b)

    const results = await trainer.uc.clonePlanToClients.execute(plan.id, [a.id, b.id])
    expect(results.map((r) => r.ok)).toEqual([true, true])

    for (const client of [a, b]) {
      const [copy] = await client.uc.getAllPlans.execute()
      expect(copy).toMatchObject({ name: 'Template Plan', createdBy: trainer.id, isTemplate: false })
      const routines = await client.uc.getAllRoutines.execute()
      expect(routines).toMatchObject([{ name: 'Template Day A', planId: copy!.id, createdBy: trainer.id, isTemplate: false }])
      expect(routines[0]!.exercises).toMatchObject(inPlan.exercises.map(({ exerciseId, sets, repsMin, repsMax }) => ({ exerciseId, sets, repsMin, repsMax })))
    }

    // Editing A's copy changes neither the template nor B's copy
    const [aCopy] = await clientRoutines(trainer, a)
    await trainer.uc.updateRoutine.execute({
      id: aCopy!.id,
      targetUserId: a.id,
      exercises: [{ exerciseId: ex1, orderIndex: 0, sets: 6, repsMin: 3, repsMax: null }],
    })
    const template = (await trainer.uc.getTemplates.execute()).routines.find((r) => r.id === inPlan.id)
    expect(template?.exercises).toHaveLength(2)
    expect((await clientRoutines(trainer, b))[0]!.exercises).toHaveLength(2)
  })

  it('clones a loose routine; non-clients and other trainers are refused', async () => {
    const { trainer, plan, loose } = await trainerWithTemplates()
    const client = await createUser('Client')
    const stranger = await createUser('Stranger')
    await linkByEmail(trainer, client)

    const results = await trainer.uc.cloneRoutineToClients.execute(loose.id, [client.id, stranger.id])
    expect(results).toMatchObject([
      { clientId: client.id, ok: true },
      { clientId: stranger.id, ok: false, error: expect.stringMatching(/active clients/) },
    ])
    expect(await clientRoutines(client, client)).toMatchObject([{ name: 'Template Finisher', planId: null }])
    expect(await stranger.uc.getAllRoutines.execute()).toEqual([])

    const otherTrainer = await createUser('Other', { trainer: true })
    await linkByEmail(otherTrainer, client)
    const [theft] = await otherTrainer.uc.clonePlanToClients.execute(plan.id, [client.id])
    expect(theft).toMatchObject({ ok: false, error: expect.stringMatching(/Template not found/) })
  })

  it("templates stay hidden from the trainer's own coach", async () => {
    const { trainer, plan, loose } = await trainerWithTemplates()
    const headCoach = await createUser('HeadCoach', { trainer: true })
    await linkByEmail(headCoach, trainer)

    expect((await headCoach.uc.getAllPlans.execute(trainer.id)).map((p) => p.id)).not.toContain(plan.id)
    expect(await headCoach.uc.getAllRoutines.execute(trainer.id)).toEqual([])
    const { data } = await headCoach.client.from('routines').select('id').eq('id', loose.id)
    expect(data).toEqual([])
    expect(await attempt(() => headCoach.uc.deletePlan.execute(plan.id, trainer.id))).toBeNull()
    expect((await trainer.uc.getTemplates.execute()).plans).toHaveLength(1)
  })
})
