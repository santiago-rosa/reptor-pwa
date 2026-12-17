import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, makeAdmin, type TestUser } from './harness'

const gymFor = async (owner: TestUser, name: string) => {
  const admin = await createUser(`${name.replace(/\W/g, "")}Admin`)
  await makeAdmin(admin)
  return { admin, gym: await admin.uc.createOrganization.execute({ name, ownerEmail: owner.email }) }
}

/** P36.2: joining and leaving gyms with the owner's links. */
describe('gym joining (P36.2)', () => {
  it('a coach and a member join with the owner\'s links; the coach gets Trainer Mode; the owner sees them', async () => {
    const owner = await createUser('JoinOwner')
    const coach = await createUser('JoinCoach')
    const member = await createUser('JoinMember')
    const { gym } = await gymFor(owner, 'Join Gym')

    const coachLink = await owner.uc.createGymInvite.execute(gym.id, 'coach')
    const memberLink = await owner.uc.createGymInvite.execute(gym.id, 'member')
    expect(coachLink.expiresAt).not.toBeNull()
    expect(memberLink.expiresAt).toBeNull()
    expect((await owner.uc.getGymInvites.execute(gym.id)).map((i) => i.role).sort()).toEqual(['coach', 'member'])

    expect(await coach.uc.lookupGymInvite.execute(coachLink.code)).toMatchObject({ orgName: 'Join Gym', role: 'coach', usable: true, myRole: null })
    expect(await coach.uc.joinGym.execute(coachLink.code)).toBe('coach')
    expect((await coach.uc.getCurrentProfile.execute())?.isTrainer).toBe(true)
    expect(await member.uc.joinGym.execute(memberLink.code)).toBe('member')
    expect((await member.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)
    expect((await member.uc.getMyOrganizations.execute())[0]).toMatchObject({ role: 'member', organization: { name: 'Join Gym' } })

    const people = await owner.uc.getGymPeople.execute(gym.id)
    expect(people.map((p) => [p.email, p.role])).toEqual(expect.arrayContaining([
      [owner.email, 'owner'], [coach.email, 'coach'], [member.email, 'member'],
    ]))
    // Staff read every name; a member reads only the staff
    expect((await coach.uc.getGymPeople.execute(gym.id)).find((p) => p.userId === member.id)?.email).toBe(member.email)
    expect((await member.client.from('profiles').select('id').eq('id', coach.id)).data).toHaveLength(1)
    expect((await coach.uc.getGymInvites.execute(gym.id))).toEqual([])
    expect((await attempt(() => coach.uc.createGymInvite.execute(gym.id, 'member')))?.message).toMatch(/Only the gym owner/)
  })

  it('a replaced link stops working, members leave and the owner removes people; personal coaching is untouched', async () => {
    const owner = await createUser('LeaveOwner')
    const coach = await createUser('LeaveCoach', { trainer: true })
    const personal = await createUser('LeavePersonal')
    const member = await createUser('LeaveMember')
    const other = await createUser('LeaveOther')
    const { gym } = await gymFor(owner, 'Leave Gym')
    await linkByEmail(coach, personal)

    const first = await owner.uc.createGymInvite.execute(gym.id, 'member')
    const second = await owner.uc.createGymInvite.execute(gym.id, 'member')
    expect((await other.uc.lookupGymInvite.execute(first.code))?.usable).toBe(false)
    expect((await attempt(() => other.uc.joinGym.execute(first.code)))?.message).toMatch(/no longer valid/)

    await member.uc.joinGym.execute(second.code)
    await coach.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'coach')).code)
    expect((await attempt(() => owner.uc.leaveGym.execute(gym.id)))?.message).toMatch(/owner cannot leave/)

    await member.uc.leaveGym.execute(gym.id)
    expect(await member.uc.getMyOrganizations.execute()).toEqual([])
    await owner.uc.removeGymPerson.execute(gym.id, coach.id)
    expect(await coach.uc.getMyOrganizations.execute()).toEqual([])
    expect((await owner.uc.getGymPeople.execute(gym.id)).map((p) => p.userId)).toEqual([owner.id])

    // The removed coach keeps Trainer Mode and their personal client
    expect((await coach.uc.getCurrentProfile.execute())?.isTrainer).toBe(true)
    expect((await coach.uc.getMyClients.execute()).map((c) => c.clientId)).toContain(personal.id)
  })

  it('a coach link cannot undo the admin\'s revoke', async () => {
    const owner = await createUser('RevokeOwner')
    const revoked = await createUser('RevokedCoach', { trainer: true })
    const { admin, gym } = await gymFor(owner, 'Revoke Gym')
    await admin.uc.setTrainerMode.execute(revoked.id, false)

    const link = await owner.uc.createGymInvite.execute(gym.id, 'coach')
    expect((await revoked.uc.lookupGymInvite.execute(link.code))?.coachAccessRevoked).toBe(true)
    expect((await attempt(() => revoked.uc.joinGym.execute(link.code)))?.message).toMatch(/Coach access was turned off/)
    expect((await revoked.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)
  })
})
