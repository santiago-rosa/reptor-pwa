import { describe, it, expect } from 'vitest'
import { createUser, makeAdmin } from './harness'

/** P36.5b: the gym's template library through the app's use cases (what gymTemplateStore runs). */
describe('gym template library (P36.5b)', () => {
  it('build, share, edit, assign and delete gym templates; personal templates stay apart', async () => {
    const admin = await createUser('LibAdmin')
    const owner = await createUser('LibOwner')
    const leo = await createUser('LibLeo', { trainer: true })
    const mia = await createUser('LibMia')
    const ana = await createUser('LibAna')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Library Gym', ownerEmail: owner.email })
    const coachLink = await owner.uc.createGymInvite.execute(gym.id, 'coach')
    await leo.uc.joinGym.execute(coachLink.code)
    await mia.uc.joinGym.execute(coachLink.code)
    await ana.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'member')).code)
    const [exercise] = await leo.uc.getAllExercises.execute()

    // Leo builds a gym template plan with a routine, plus a personal template of his own
    const tpl = await leo.uc.createPlan.execute({ name: 'Gym 12-week', isTemplate: true, orgId: gym.id })
    expect(tpl).toMatchObject({ isTemplate: true, orgId: gym.id, userId: null })
    const day = await leo.uc.createRoutine.execute({
      name: 'Week 1 day 1', isTemplate: true, orgId: gym.id, planId: tpl.id,
      exercises: [{ exerciseId: exercise!.id, orderIndex: 0, sets: 3, repsMin: 8, repsMax: null }],
    })
    const personal = await leo.uc.createPlan.execute({ name: 'Leo personal', isTemplate: true })

    // The gym's library and Leo's personal one never mix
    const gymLib = await mia.uc.getTemplates.execute(gym.id)
    expect(gymLib.plans.map((p) => p.id)).toEqual([tpl.id])
    expect(gymLib.routines.map((r) => r.id)).toEqual([day.id])
    const leoLib = await leo.uc.getTemplates.execute()
    expect(leoLib.plans.map((p) => p.id)).toEqual([personal.id])

    // Mia renames the plan and edits Leo's routine (the gym's, so no owner)
    await mia.uc.updatePlan.execute({ id: tpl.id, name: 'Gym 12-week v2', targetUserId: null })
    const edited = await mia.uc.updateRoutine.execute({
      id: day.id, name: 'Week 1 day 1', planId: tpl.id, targetUserId: null,
      exercises: [{ exerciseId: exercise!.id, orderIndex: 0, sets: 5, repsMin: 5, repsMax: null }],
    })
    expect(edited).toMatchObject({ createdBy: leo.id, exercises: [expect.objectContaining({ sets: 5 })] })

    // Mia assigns it to Ana
    const [result] = await mia.uc.cloneGymPlanToMembers.execute(tpl.id, [ana.id])
    expect(result).toMatchObject({ clientId: ana.id, ok: true })
    const anaPlans = await ana.uc.getAllPlans.execute()
    expect(anaPlans.find((p) => p.name === 'Gym 12-week v2')).toMatchObject({ orgId: gym.id, createdBy: mia.id })

    // Only the owner deletes it; Ana's copy stays
    await leo.uc.deletePlan.execute(tpl.id, null)
    expect((await mia.uc.getTemplates.execute(gym.id)).plans).toHaveLength(1)
    await owner.uc.deletePlan.execute(tpl.id, null)
    expect((await mia.uc.getTemplates.execute(gym.id)).plans).toEqual([])
    expect((await ana.uc.getAllPlans.execute()).some((p) => p.name === 'Gym 12-week v2')).toBe(true)
  })
})
