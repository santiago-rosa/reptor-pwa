import { describe, it, expect } from 'vitest'
import { attempt, createUser, grantTrainerMode, makeAdmin } from './harness'

/** P35.2: the admin sends a single-use coach invite link; whoever uses it gets Trainer Mode, once. */
describe('coach invite links (P35.2)', () => {
  it('the admin creates a link, an athlete uses it and is a coach; the link is then used up', async () => {
    const admin = await createUser('InviteAdmin')
    const coach = await createUser('InvitedCoach')
    const late = await createUser('LateCoach')
    await makeAdmin(admin)

    const invite = await admin.uc.createCoachInvite.execute('  @invited on IG  ')
    expect(invite).toMatchObject({ label: '@invited on IG', status: 'open', usedBy: null, closedAt: null })
    expect(invite.code).toMatch(/^[0-9A-F]{12}$/)
    const days = (Date.parse(invite.expiresAt) - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(13.9)
    expect(days).toBeLessThan(14.1)

    // Codes are case-insensitive, as typed from a DM
    expect(await coach.uc.lookupCoachInvite.execute(invite.code.toLowerCase())).toEqual({
      status: 'open', usedByMe: false, alreadyCoach: false, coachAccessRevoked: false,
    })
    expect(await coach.uc.acceptCoachInvite.execute(invite.code)).toBe('approved')
    expect((await coach.uc.getCurrentProfile.execute())?.isTrainer).toBe(true)
    expect(await coach.uc.getCoachAccess.execute()).toBe('approved')
    // ...and can coach straight away
    expect((await coach.uc.inviteClient.execute(null)).inviteCode).toBeTruthy()
    expect(await coach.uc.lookupCoachInvite.execute(invite.code)).toMatchObject({ status: 'used', usedByMe: true, alreadyCoach: true })

    // Someone else gets nothing from the same link
    expect(await late.uc.lookupCoachInvite.execute(invite.code)).toMatchObject({ status: 'used', usedByMe: false })
    expect((await attempt(() => late.uc.acceptCoachInvite.execute(invite.code)))?.message).toMatch(/no longer valid/)
    expect((await late.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)

    const listed = (await admin.uc.listCoachInvites.execute()).find((i) => i.id === invite.id)
    expect(listed).toMatchObject({ status: 'used', usedBy: { id: coach.id, email: coach.email, fullName: coach.fullName } })
    expect(listed?.closedAt).toBeTruthy()
    expect((await admin.uc.listAdminCoaches.execute()).some((c) => c.id === coach.id)).toBe(true)
  })

  it('only the admin creates, lists and revokes; a revoked link explains itself', async () => {
    const admin = await createUser('RevokeAdmin')
    const athlete = await createUser('RevokeAthlete')
    const coach = await createUser('RevokeNotAdmin', { trainer: true })
    await makeAdmin(admin)

    expect((await attempt(() => coach.uc.createCoachInvite.execute('x')))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => athlete.uc.listCoachInvites.execute()))?.message).toMatch(/Not allowed/)

    const invite = await admin.uc.createCoachInvite.execute(null)
    expect(invite.label).toBeNull()
    expect((await attempt(() => coach.uc.revokeCoachInvite.execute(invite.id)))?.message).toMatch(/Not allowed/)
    await admin.uc.revokeCoachInvite.execute(invite.id)
    await admin.uc.revokeCoachInvite.execute(invite.id)
    expect((await admin.uc.listCoachInvites.execute()).find((i) => i.id === invite.id)?.status).toBe('revoked')

    expect(await athlete.uc.lookupCoachInvite.execute(invite.code)).toMatchObject({ status: 'revoked' })
    expect((await attempt(() => athlete.uc.acceptCoachInvite.execute(invite.code)))?.message).toMatch(/no longer valid/)
    expect(await athlete.uc.lookupCoachInvite.execute('NOTAREALCODE')).toBeNull()
    // The table itself is out of reach
    const { error } = await athlete.client.from('coach_invites').select('code')
    expect(error?.code).toBe('42501')
  })

  it('an existing coach and a revoked account are refused without using the link up', async () => {
    const admin = await createUser('KeepOpenAdmin')
    const coach = await createUser('AlreadyCoach', { trainer: true })
    const revoked = await createUser('RevokedCoach')
    await makeAdmin(admin)
    await grantTrainerMode(revoked)
    await admin.uc.setTrainerMode.execute(revoked.id, false)

    const invite = await admin.uc.createCoachInvite.execute('keep open')
    expect(await coach.uc.lookupCoachInvite.execute(invite.code)).toMatchObject({ status: 'open', alreadyCoach: true })
    expect(await attempt(() => coach.uc.acceptCoachInvite.execute(invite.code))).not.toBeNull()
    expect(await revoked.uc.lookupCoachInvite.execute(invite.code)).toMatchObject({ status: 'open', coachAccessRevoked: true })
    expect(await attempt(() => revoked.uc.acceptCoachInvite.execute(invite.code))).not.toBeNull()
    expect((await revoked.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)
    expect((await admin.uc.listCoachInvites.execute()).find((i) => i.id === invite.id)?.status).toBe('open')
  })
})
