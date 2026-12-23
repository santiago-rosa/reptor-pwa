import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, logWorkout, makeAdmin, ownRoutine } from './harness'

const HOUR = 3_600_000
const activeIds = (links: { status: string; clientId?: string | null; trainerId?: string }[], key: 'clientId' | 'trainerId') =>
  links.filter((l) => l.status === 'active').map((l) => l[key])

/** P39.3: the admin cuts links from the org chart, with the same effect as the people's own unlink. */
describe('admin unlink from the org chart (P39.3)', () => {
  it('a coach ↔ client link: both rosters drop it and the coach keeps only the history before it', async () => {
    const admin = await createUser('UnlinkAdmin')
    const coach = await createUser('UnlinkCoach', { trainer: true })
    const client = await createUser('UnlinkClient')
    await makeAdmin(admin)
    const link = await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Client Routine', 1)
    const before = await logWorkout(client, routine, { startedAt: new Date(Date.now() - 2 * HOUR) })

    expect(await attempt(() => coach.uc.unlinkFromOrgChart.execute({ kind: 'coach_client', linkId: link.id }))).not.toBeNull()
    await admin.uc.unlinkFromOrgChart.execute({ kind: 'coach_client', linkId: link.id })

    expect(activeIds(await coach.uc.getMyClients.execute(), 'clientId')).not.toContain(client.id)
    expect(activeIds(await client.uc.getMyTrainers.execute(), 'trainerId')).not.toContain(coach.id)
    const after = await logWorkout(client, routine, { startedAt: new Date(Date.now() + 60_000) })
    expect((await coach.uc.getWorkoutHistory.execute(client.id)).map((s) => s.id)).toEqual([before.id])
    expect(await coach.repos.sessions.findById(after.id, client.id)).toBeNull()
    expect(await attempt(() => coach.uc.createPlan.execute({ name: 'New', userId: client.id }))).not.toBeNull()
    // The org chart follows, and a second unlink is refused
    const tree = await admin.uc.listLinkTree.execute()
    expect(tree.some((r) => r.kind === 'coach_client' && r.linkId === link.id)).toBe(false)
    expect(tree.some((r) => r.kind === 'unlinked' && r.person?.id === client.id)).toBe(true)
    expect(await attempt(() => admin.uc.unlinkFromOrgChart.execute({ kind: 'coach_client', linkId: link.id }))).not.toBeNull()
  })

  it('a gym coach and member: they leave the gym, the owner can\'t be removed, the log says Reptor', async () => {
    const admin = await createUser('GymUnlinkAdmin')
    const owner = await createUser('GymUnlinkOwner')
    const coach = await createUser('GymUnlinkCoach')
    const member = await createUser('GymUnlinkMember')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Unlink Gym', ownerEmail: owner.email })
    await coach.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'coach')).code)
    await member.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'member')).code)

    expect((await attempt(() => admin.uc.unlinkFromOrgChart.execute({ kind: 'gym', orgId: gym.id, userId: owner.id })))?.message).toMatch(/change the owner/)
    await admin.uc.unlinkFromOrgChart.execute({ kind: 'gym', orgId: gym.id, userId: coach.id })
    await admin.uc.unlinkFromOrgChart.execute({ kind: 'gym', orgId: gym.id, userId: member.id })

    expect((await owner.uc.getGymPeople.execute(gym.id)).map((p) => p.userId)).toEqual([owner.id])
    expect(await coach.uc.getMyOrganizations.execute()).toEqual([])
    expect(await member.uc.getMyOrganizations.execute()).toEqual([])
    expect((await coach.uc.getCurrentProfile.execute())?.isTrainer).toBe(true)
    const log = await owner.uc.getGymActionLog.execute(gym.id)
    expect(log.filter((a) => a.action === 'remove' && a.detail === 'reptor').map((a) => a.targetName).sort()).toEqual(
      [coach.fullName, member.fullName].sort()
    )
  })

  it('a pending invite: cancelled, it no longer works; an accepted one must be unlinked instead', async () => {
    const admin = await createUser('InviteUnlinkAdmin')
    const coach = await createUser('InviteUnlinkCoach', { trainer: true })
    const late = await createUser('InviteUnlinkLate')
    await makeAdmin(admin)
    const invite = await coach.uc.inviteClient.execute(null)
    await admin.uc.unlinkFromOrgChart.execute({ kind: 'invite', linkId: invite.id })
    expect(await attempt(() => late.uc.acceptInvite.execute({ code: invite.inviteCode }))).not.toBeNull()
    expect(activeIds(await late.uc.getMyTrainers.execute(), 'trainerId')).toEqual([])

    const accepted = await linkByEmail(coach, late)
    expect((await attempt(() => admin.uc.unlinkFromOrgChart.execute({ kind: 'invite', linkId: accepted.id })))?.message).toMatch(/no longer pending/)
  })
})
