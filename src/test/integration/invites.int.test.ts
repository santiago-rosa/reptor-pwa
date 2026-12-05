import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByCode, linkByEmail } from './harness'

describe('trainer invites and links', () => {
  it('email invite: the client sees it pending, accepts, and both sides see the link', async () => {
    const trainer = await createUser('Coach', { trainer: true })
    const athlete = await createUser('Athlete')

    const invite = await trainer.uc.inviteClient.execute(athlete.email.toUpperCase())
    expect(invite).toMatchObject({ status: 'pending', inviteEmail: athlete.email, clientId: null })

    // Inviting the same email again reuses the pending invite
    expect((await trainer.uc.inviteClient.execute(athlete.email)).id).toBe(invite.id)

    const pending = await athlete.uc.getPendingInvites.execute()
    expect(pending).toMatchObject([{ id: invite.id, trainerId: trainer.id, trainerName: 'Coach Tester' }])

    const link = await athlete.uc.acceptInvite.execute({ inviteId: invite.id })
    expect(link).toMatchObject({ id: invite.id, status: 'active', clientId: athlete.id, endedAt: null })

    expect(await athlete.uc.getPendingInvites.execute()).toEqual([])
    expect(await trainer.uc.getMyClients.execute()).toMatchObject([
      { id: link.id, clientId: athlete.id, clientName: 'Athlete Tester', status: 'active' },
    ])
    expect(await athlete.uc.getMyTrainers.execute()).toMatchObject([{ trainerId: trainer.id, trainerName: 'Coach Tester' }])
    expect(await trainer.uc.getClientStats.execute()).toMatchObject([{ clientId: athlete.id, workoutsLast7Days: 0, volumeLast7Days: 0, plansCount: 0 }])
  })

  it('an email invite only works for that email', async () => {
    const trainer = await createUser('Coach', { trainer: true })
    const athlete = await createUser('Athlete')
    const stranger = await createUser('Stranger')

    const invite = await trainer.uc.inviteClient.execute(athlete.email)
    expect(await stranger.uc.getPendingInvites.execute()).toEqual([])
    expect((await attempt(() => stranger.uc.acceptInvite.execute({ inviteId: invite.id })))?.message).toMatch(/different email/)
    expect((await attempt(() => stranger.uc.acceptInvite.execute({ code: invite.inviteCode })))?.message).toMatch(/different email/)
    expect(await trainer.uc.getMyClients.execute()).toMatchObject([{ status: 'pending', clientId: null }])
  })

  it('link invite: lookup by code, then accept', async () => {
    const trainer = await createUser('Coach', { trainer: true })
    const athlete = await createUser('Athlete')

    const invite = await trainer.uc.inviteClient.execute(null)
    expect(invite.inviteEmail).toBeNull()

    const lookup = await athlete.uc.getInviteByCode.execute(invite.inviteCode.toLowerCase())
    expect(lookup).toMatchObject({ id: invite.id, trainerName: 'Coach Tester', status: 'pending', requiresEmail: false, isOwnInvite: false })
    expect(await trainer.uc.getInviteByCode.execute(invite.inviteCode)).toMatchObject({ isOwnInvite: true })

    const link = await athlete.uc.acceptInvite.execute({ code: invite.inviteCode })
    expect(link).toMatchObject({ status: 'active', clientId: athlete.id })
    expect(await athlete.uc.getInviteByCode.execute(invite.inviteCode)).toMatchObject({ status: 'active' })

    // A used link is gone for anyone else
    const stranger = await createUser('Stranger')
    expect(await stranger.uc.getInviteByCode.execute(invite.inviteCode)).toBeNull()
    expect(await attempt(() => stranger.uc.acceptInvite.execute({ code: invite.inviteCode }))).not.toBeNull()
  })

  it('declining an email invite archives it', async () => {
    const trainer = await createUser('Coach', { trainer: true })
    const athlete = await createUser('Athlete')
    const invite = await trainer.uc.inviteClient.execute(athlete.email)

    await athlete.uc.declineInvite.execute(invite.id)
    expect(await athlete.uc.getPendingInvites.execute()).toEqual([])
    expect(await trainer.uc.getMyClients.execute()).toMatchObject([{ id: invite.id, status: 'archived', clientId: null }])
    expect(await attempt(() => athlete.uc.acceptInvite.execute({ inviteId: invite.id }))).not.toBeNull()
  })

  it('re-linking after an unlink reuses the original link row', async () => {
    const trainer = await createUser('Coach', { trainer: true })
    const athlete = await createUser('Athlete')
    const first = await linkByEmail(trainer, athlete)

    const archived = await athlete.uc.archiveLink.execute(first.id)
    expect(archived.status).toBe('archived')
    expect(archived.endedAt).toBeTruthy()

    const again = await linkByCode(trainer, athlete)
    expect(again).toMatchObject({ id: first.id, status: 'active', endedAt: null })
    const rows = (await trainer.uc.getMyClients.execute()).filter((l) => l.clientId === athlete.id)
    expect(rows).toHaveLength(1)
  })

  it('guards: Trainer Mode, own invites, already-linked clients', async () => {
    const trainer = await createUser('Coach', { trainer: true })
    const athlete = await createUser('Athlete')

    expect((await attempt(() => athlete.uc.inviteClient.execute(null)))?.message).toMatch(/Trainer Mode/)
    expect((await attempt(() => trainer.uc.inviteClient.execute(trainer.email)))?.message).toMatch(/yourself/)

    const own = await trainer.uc.inviteClient.execute(null)
    expect((await attempt(() => trainer.uc.acceptInvite.execute({ code: own.inviteCode })))?.message).toMatch(/own invite/)

    await linkByEmail(trainer, athlete)
    expect((await attempt(() => trainer.uc.inviteClient.execute(athlete.email)))?.message).toMatch(/already your client/)

    // Links are written only through the RPCs
    const direct = await athlete.client.from('trainer_clients').insert({ trainer_id: trainer.id, client_id: athlete.id })
    expect(direct.error).not.toBeNull()
  })
})
