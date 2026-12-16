import { describe, it, expect } from 'vitest'
import { attempt, createUser, makeAdmin } from './harness'

/** P35.1: Trainer Mode is granted, not self-served. An athlete asks; only the admin answers. */
describe('coach access requests (P35.1)', () => {
  it('nobody switches on their own Trainer Mode, not even by writing the profile directly', async () => {
    const athlete = await createUser('SelfServe')
    const { error } = await athlete.client.from('profiles').update({ is_trainer: true }).eq('id', athlete.id)
    expect(error?.code).toBe('42501')
    expect((await athlete.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)
    // Without Trainer Mode, inviting clients is refused too
    expect(await attempt(() => athlete.uc.inviteClient.execute(null))).not.toBeNull()
  })

  it('an athlete asks, the admin approves, and Trainer Mode is on', async () => {
    const admin = await createUser('AccessAdmin')
    const athlete = await createUser('WannaCoach')
    await makeAdmin(admin)

    expect(await athlete.uc.getCoachAccess.execute()).toBe('none')
    expect(await athlete.uc.requestCoachAccess.execute()).toBe('pending')
    expect(await athlete.uc.requestCoachAccess.execute()).toBe('pending')

    const pending = await admin.uc.listCoachRequests.execute()
    expect(pending.filter((r) => r.userId === athlete.id)).toEqual([
      expect.objectContaining({ email: athlete.email, fullName: athlete.fullName }),
    ])

    expect(await admin.uc.decideCoachRequest.execute(athlete.id, true)).toBe('approved')
    expect((await admin.uc.listCoachRequests.execute()).some((r) => r.userId === athlete.id)).toBe(false)
    expect(await athlete.uc.getCoachAccess.execute()).toBe('approved')
    expect((await athlete.uc.getCurrentProfile.execute())?.isTrainer).toBe(true)
    expect((await admin.uc.listAdminCoaches.execute()).some((c) => c.id === athlete.id)).toBe(true)
    // ...and can now invite clients
    expect((await athlete.uc.inviteClient.execute(null)).inviteCode).toBeTruthy()
  })

  it('a declined athlete stays an athlete and can ask again; only the admin answers', async () => {
    const admin = await createUser('DeclineAdmin')
    const athlete = await createUser('Declined')
    const coach = await createUser('NotAdminCoach', { trainer: true })
    await makeAdmin(admin)
    await athlete.uc.requestCoachAccess.execute()

    expect((await attempt(() => coach.uc.listCoachRequests.execute()))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => athlete.uc.decideCoachRequest.execute(athlete.id, true)))?.message).toMatch(/Not allowed/)

    expect(await admin.uc.decideCoachRequest.execute(athlete.id, false)).toBe('declined')
    expect(await athlete.uc.getCoachAccess.execute()).toBe('declined')
    expect((await athlete.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)
    expect(await athlete.uc.requestCoachAccess.execute()).toBe('pending')

    // A coach is already approved and leaves no request behind
    expect(await coach.uc.requestCoachAccess.execute()).toBe('approved')
    expect((await admin.uc.listCoachRequests.execute()).some((r) => r.userId === coach.id)).toBe(false)
  })
})
