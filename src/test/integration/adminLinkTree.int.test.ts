import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByCode, linkByEmail, makeAdmin } from './harness'
import type { LinkTreeRow } from '@/domain/entities/LinkTree'

/** P39.1: the admin org chart's data, built from real links through the app's use cases. */
describe('admin org chart data (P39.1)', () => {
  it('lists gyms, coaches, clients, pending invites and athletes with no coach; only for the admin', async () => {
    const admin = await createUser('TreeAdmin')
    const owner = await createUser('TreeOwner')
    const gymCoach = await createUser('TreeGymCoach')
    const member = await createUser('TreeMember')
    const coach = await createUser('TreeCoach', { trainer: true })
    const shared = await createUser('TreeShared')
    const exClient = await createUser('TreeExClient')
    const loner = await createUser('TreeLoner')
    await makeAdmin(admin)

    const gym = await admin.uc.createOrganization.execute({ name: 'Tree Gym', ownerEmail: owner.email })
    const coachLink = await owner.uc.createGymInvite.execute(gym.id, 'coach')
    const memberLink = await owner.uc.createGymInvite.execute(gym.id, 'member')
    await gymCoach.uc.joinGym.execute(coachLink.code)
    await member.uc.joinGym.execute(memberLink.code)

    // `shared` has two coaches: the personal coach and the gym coach (who coaches personally too)
    const sharedLink = await linkByEmail(coach, shared)
    await linkByCode(gymCoach, shared)
    const ended = await linkByEmail(coach, exClient)
    await exClient.uc.archiveLink.execute(ended.id)
    const pendingEmail = await coach.uc.inviteClient.execute('not.yet@mail.test')
    const pendingCode = await coach.uc.inviteClient.execute(null)

    expect((await attempt(() => coach.uc.listLinkTree.execute()))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => member.uc.listLinkTree.execute()))?.message).toMatch(/Not allowed/)

    const rows = await admin.uc.listLinkTree.execute()
    const ofKind = (kind: LinkTreeRow['kind']) => rows.filter((r) => r.kind === kind)
    const emails = (list: LinkTreeRow[]) => list.map((r) => r.person?.email)

    expect(ofKind('gym').find((r) => r.org?.id === gym.id)).toMatchObject({ org: { name: 'Tree Gym' }, person: null })
    const inGym = rows.filter((r) => r.org?.id === gym.id && r.kind !== 'gym')
    expect(inGym.map((r) => `${r.kind}:${r.person?.email}`).sort()).toEqual(
      [`gym_coach:${gymCoach.email}`, `gym_member:${member.email}`, `gym_owner:${owner.email}`].sort()
    )
    expect(inGym.find((r) => r.kind === 'gym_coach')?.person).toMatchObject({ fullName: gymCoach.fullName, isTrainer: true, blocked: false })

    expect(emails(ofKind('coach'))).toEqual(expect.arrayContaining([coach.email, gymCoach.email]))
    const sharedRows = ofKind('coach_client').filter((r) => r.person?.id === shared.id)
    expect(sharedRows.map((r) => r.coach?.email).sort()).toEqual([coach.email, gymCoach.email].sort())
    expect(sharedRows.find((r) => r.coach?.id === coach.id)?.linkId).toBe(sharedLink.id)
    expect(ofKind('coach_client').some((r) => r.person?.id === exClient.id)).toBe(false)

    const invites = ofKind('pending_invite').filter((r) => r.coach?.id === coach.id)
    expect(invites.map((r) => r.linkId).sort()).toEqual([pendingEmail.id, pendingCode.id].sort())
    expect(invites.find((r) => r.linkId === pendingEmail.id)?.inviteEmail).toBe('not.yet@mail.test')
    expect(invites.find((r) => r.linkId === pendingCode.id)?.inviteEmail).toBeNull()

    const unlinked = emails(ofKind('unlinked'))
    expect(unlinked).toEqual(expect.arrayContaining([exClient.email, loner.email]))
    expect(unlinked).not.toEqual(expect.arrayContaining([admin.email]))
    for (const linked of [owner, gymCoach, member, coach, shared]) expect(unlinked).not.toContain(linked.email)
    expect(rows.every((r) => typeof r.linkedOn === 'string' && r.linkedOn.length > 0)).toBe(true)
  })
})
