import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, makeAdmin } from './harness'

/** P36.4b: a gym's staff manage a member's gym plans through the app's use cases. */
describe('gym member plans (P36.4b)', () => {
  it('two coaches share a member\'s gym plans, only the owner deletes, the member sees them, personal coaching never', async () => {
    const admin = await createUser('GymMemberAdmin')
    const owner = await createUser('GymMemberOwner')
    const leo = await createUser('GymLeo')
    const mia = await createUser('GymMia', { trainer: true })
    const member = await createUser('GymAna')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Shared Gym', ownerEmail: owner.email })
    const coachLink = await owner.uc.createGymInvite.execute(gym.id, 'coach')
    await leo.uc.joinGym.execute(coachLink.code)
    await mia.uc.joinGym.execute(coachLink.code)
    await member.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'member')).code)
    await linkByEmail(mia, member) // Mia is also Ana's personal coach
    const [exercise] = await leo.uc.getAllExercises.execute()

    // Leo writes a gym plan with a routine; Mia files her own routine into Leo's plan and edits Leo's
    const plan = await leo.uc.createPlan.execute({ name: 'Gym block', userId: member.id, orgId: gym.id })
    const dayA = await leo.uc.createRoutine.execute({
      name: 'Day A', userId: member.id, orgId: gym.id, planId: plan.id,
      exercises: [{ exerciseId: exercise!.id, orderIndex: 0, sets: 3, repsMin: 8, repsMax: null }],
    })
    const dayB = await mia.uc.createRoutine.execute({
      name: 'Day B', userId: member.id, orgId: gym.id, planId: plan.id,
      exercises: [{ exerciseId: exercise!.id, orderIndex: 0, sets: 4, repsMin: 5, repsMax: null }],
    })
    const edited = await mia.uc.updateRoutine.execute({
      id: dayA.id, name: 'Day A v2', planId: plan.id, targetUserId: member.id,
      exercises: [{ exerciseId: exercise!.id, orderIndex: 0, sets: 5, repsMin: 5, repsMax: null }],
    })
    expect(edited).toMatchObject({ name: 'Day A v2', createdBy: leo.id })

    // The gym's view: both routines, in Leo's plan
    const gymRoutines = await leo.uc.getAllRoutines.execute(member.id, gym.id)
    expect(gymRoutines.map((r) => r.name).sort()).toEqual(['Day A v2', 'Day B'])
    expect(gymRoutines.every((r) => r.planId === plan.id)).toBe(true)

    // Mia's Trainer Mode view of Ana: personal only
    expect(await mia.uc.getAllRoutines.execute(member.id)).toEqual([])

    // Ana sees them in her app, with the gym's name
    const mine = await member.uc.getAllRoutines.execute()
    expect(mine.find((r) => r.id === dayB.id)).toMatchObject({ orgId: gym.id, orgName: 'Shared Gym', createdBy: mia.id })

    // Only the owner deletes: a coach's delete changes nothing
    await attempt(() => leo.uc.deleteRoutine.execute(dayB.id, member.id))
    expect((await owner.uc.getAllRoutines.execute(member.id, gym.id)).map((r) => r.id)).toContain(dayB.id)
    await owner.uc.deleteRoutine.execute(dayB.id, member.id)
    await owner.uc.deletePlan.execute(plan.id, member.id)
    const left = await leo.uc.getAllRoutines.execute(member.id, gym.id)
    expect(left.map((r) => [r.name, r.planId])).toEqual([['Day A v2', null]])
  })
})
