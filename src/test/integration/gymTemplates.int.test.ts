import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, makeAdmin } from './harness'

/** P36.5a: gym templates belong to the gym; assigning copies one into a member's gym plans. */
describe('gym templates (P36.5a)', () => {
  it('coaches share the gym\'s templates, assign them to members, and personal and gym templates never mix', async () => {
    const admin = await createUser('TplAdmin')
    const owner = await createUser('TplOwner')
    const leo = await createUser('TplLeo', { trainer: true })
    const mia = await createUser('TplMia')
    const member = await createUser('TplAna')
    const personal = await createUser('TplPersonal')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Template Gym', ownerEmail: owner.email })
    const coachLink = await owner.uc.createGymInvite.execute(gym.id, 'coach')
    await leo.uc.joinGym.execute(coachLink.code)
    await mia.uc.joinGym.execute(coachLink.code)
    await member.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'member')).code)
    await linkByEmail(leo, personal)
    const [exercise] = await leo.uc.getAllExercises.execute()

    // Leo writes a gym template (owner-less) with one routine
    const tpl = await leo.client.from('plans').insert({ name: 'Gym 12-week', user_id: null, org_id: gym.id, is_template: true }).select('id').single()
    expect(tpl.error).toBeNull()
    const day = await leo.client.from('routines')
      .insert({ name: 'Week 1 day 1', user_id: null, org_id: gym.id, is_template: true, plan_id: tpl.data!.id }).select('id').single()
    expect(day.error).toBeNull()
    expect((await leo.client.from('routine_exercises').insert({ routine_id: day.data!.id, exercise_id: exercise!.id, sets: 3, reps_min: 8 })).error).toBeNull()

    // Mia, another gym coach, sees and edits it; the member never sees it
    expect((await mia.client.from('plans').update({ name: 'Gym 12-week v2' }).eq('id', tpl.data!.id).select('id')).data).toHaveLength(1)
    expect((await member.client.from('plans').select('id').eq('id', tpl.data!.id)).data).toEqual([])

    // It never appears among Leo's personal templates (the app's own query)
    const personalTemplates = await leo.uc.getTemplates.execute()
    expect([...personalTemplates.plans.map((p) => p.id)]).not.toContain(tpl.data!.id)

    // Mia assigns it to Ana: Ana's gym plan, credited to Mia, with the routine and its exercise
    const copy = await mia.client.rpc('clone_gym_plan_to_member', { p_plan_id: tpl.data!.id, p_member_id: member.id })
    expect(copy.error).toBeNull()
    const anaPlans = await member.uc.getAllPlans.execute()
    expect(anaPlans.find((p) => p.id === copy.data)).toMatchObject({ name: 'Gym 12-week v2', orgId: gym.id, createdBy: mia.id })
    const anaRoutines = await member.uc.getAllRoutines.execute()
    expect(anaRoutines.find((r) => r.planId === copy.data)?.exercises).toHaveLength(1)

    // Rule 11 both ways
    const toPersonal = await leo.client.rpc('clone_plan_to_client', { p_plan_id: tpl.data!.id, p_client_id: personal.id })
    expect(toPersonal.error?.message).toMatch(/Template not found/)
    const leoPersonalTpl = await leo.uc.createPlan.execute({ name: 'Leo personal', isTemplate: true })
    const toGym = await leo.client.rpc('clone_gym_plan_to_member', { p_plan_id: leoPersonalTpl.id, p_member_id: member.id })
    expect(toGym.error?.message).toMatch(/Template not found/)

    // Only the owner deletes it; Ana's copy stays
    expect((await leo.client.from('plans').delete().eq('id', tpl.data!.id).select('id')).data).toEqual([])
    expect((await owner.client.from('plans').delete().eq('id', tpl.data!.id).select('id')).data).toHaveLength(1)
    expect((await member.uc.getAllPlans.execute()).some((p) => p.id === copy.data)).toBe(true)
  })
})
