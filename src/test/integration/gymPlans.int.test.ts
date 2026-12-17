import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, makeAdmin, type TestUser } from './harness'

/** Owner, a coach who is also the member's personal coach, and the member, all in one gym */
const setup = async () => {
  const admin = await createUser('GymPlansAdmin')
  const owner = await createUser('GymPlansOwner')
  const coach = await createUser('GymPlansCoach', { trainer: true })
  const member = await createUser('GymPlansMember')
  await makeAdmin(admin)
  const gym = await admin.uc.createOrganization.execute({ name: 'Plans Gym', ownerEmail: owner.email })
  const coachLink = await owner.uc.createGymInvite.execute(gym.id, 'coach')
  const memberLink = await owner.uc.createGymInvite.execute(gym.id, 'member')
  await coach.uc.joinGym.execute(coachLink.code)
  await member.uc.joinGym.execute(memberLink.code)
  return { owner, coach, member, gym }
}

const insertGymPlan = async (author: TestUser, memberId: string, orgId: string, name: string) => {
  const { data, error } = await author.client.from('plans').insert({ name, user_id: memberId, org_id: orgId }).select('id').single()
  if (error) throw new Error(error.message)
  return data.id as string
}

/** P36.4a: gym plans in the database, read through the app's real queries. */
describe('gym plans (P36.4a)', () => {
  it('the member sees a gym plan with its gym and coach; personal coaching never shows it', async () => {
    const { coach, member, gym } = await setup()
    await linkByEmail(coach, member) // the gym coach is also the member's personal coach
    await insertGymPlan(coach, member.id, gym.id, 'Gym block')
    await coach.uc.createPlan.execute({ name: 'Personal block', userId: member.id })

    const mine = await member.uc.getAllPlans.execute()
    expect(mine.find((p) => p.name === 'Gym block')).toMatchObject({ orgId: gym.id, orgName: 'Plans Gym', createdBy: coach.id })
    expect(mine.find((p) => p.name === 'Personal block')).not.toHaveProperty('orgId')

    // Trainer Mode's view of the client: personal plans only
    const coachView = await coach.uc.getAllPlans.execute(member.id)
    expect(coachView.map((p) => p.name)).toEqual(['Personal block'])
  })

  it('any gym coach edits, only the owner deletes, and the member can do neither', async () => {
    const { owner, coach, member, gym } = await setup()
    const id = await insertGymPlan(coach, member.id, gym.id, 'Shared block')

    const edited = await owner.client.from('plans').update({ name: 'Shared block v2' }).eq('id', id).select('id')
    expect(edited.data).toHaveLength(1)
    const memberEdit = await member.client.from('plans').update({ name: 'Mine' }).eq('id', id).select('id')
    expect(memberEdit.data).toEqual([])
    const coachDelete = await coach.client.from('plans').delete().eq('id', id).select('id')
    expect(coachDelete.data).toEqual([])
    const ownerDelete = await owner.client.from('plans').delete().eq('id', id).select('id')
    expect(ownerDelete.data).toHaveLength(1)

    const selfTagged = await member.client.from('plans').insert({ name: 'Self', user_id: member.id, org_id: gym.id })
    expect(selfTagged.error?.code).toBe('42501')
  })
})
