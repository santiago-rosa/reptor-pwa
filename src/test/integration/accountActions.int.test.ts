import { describe, it, expect } from 'vitest'
import { anonClient, attempt, createUser, linkByEmail, logWorkout, makeAdmin, ownRoutine } from './harness'

/** P33.5: the admin revokes / restores Trainer Mode and blocks / unblocks accounts. */
describe('admin account actions (P33.5)', () => {
  it('revoking pauses all coach access, the client keeps everything, and restoring brings it back', async () => {
    const admin = await createUser('ActionsAdmin')
    const coach = await createUser('RevokedCoach', { trainer: true })
    const client = await createUser('KeptClient')
    await makeAdmin(admin)
    await linkByEmail(coach, client)
    const plan = await coach.uc.createPlan.execute({ name: 'Coach block', userId: client.id })
    await logWorkout(client, await ownRoutine(client))

    const clientWorkouts = async () =>
      (await coach.client.from('workout_sessions').select('id').eq('user_id', client.id)).data?.length ?? 0
    expect(await clientWorkouts()).toBe(1)

    expect(await admin.uc.setTrainerMode.execute(coach.id, false)).toBe(false)
    expect((await coach.uc.getCurrentProfile.execute())?.isTrainer).toBe(false)
    expect(await coach.uc.getCoachAccess.execute()).toBe('revoked')
    expect(await coach.uc.requestCoachAccess.execute()).toBe('revoked')
    expect(await clientWorkouts()).toBe(0)
    expect(await coach.uc.getAllPlans.execute(client.id)).toEqual([])
    expect(await attempt(() => coach.uc.inviteClient.execute(null))).not.toBeNull()
    // The client keeps the coach's plan and the link
    expect((await client.uc.getAllPlans.execute()).map((p) => p.id)).toContain(plan.id)
    expect((await client.uc.getMyTrainers.execute()).some((t) => t.trainerId === coach.id)).toBe(true)
    // The admin still lists the coach, marked off
    expect((await admin.uc.listAdminCoaches.execute()).find((c) => c.id === coach.id)).toMatchObject({ isTrainer: false, blocked: false })

    expect(await admin.uc.setTrainerMode.execute(coach.id, true)).toBe(true)
    expect(await clientWorkouts()).toBe(1)
    expect((await coach.uc.getAllPlans.execute(client.id)).map((p) => p.id)).toContain(plan.id)
  })

  it('a blocked account cannot sign in until unblocked; nobody but the admin can block, and admins never', async () => {
    const admin = await createUser('BlockAdmin')
    const otherAdmin = await createUser('OtherAdmin')
    const athlete = await createUser('Blocked')
    await makeAdmin(admin)
    await makeAdmin(otherAdmin)

    expect((await attempt(() => athlete.uc.setAccountBlocked.execute(admin.id, true)))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => admin.uc.setAccountBlocked.execute(otherAdmin.id, true)))?.message).toMatch(/admin cannot be blocked/)

    expect(await admin.uc.setAccountBlocked.execute(athlete.id, true)).toBe(true)
    const blocked = await anonClient().auth.signInWithPassword({ email: athlete.email, password: athlete.password })
    expect(blocked.error?.message).toMatch(/banned/i)
    // Their session is over: the refresh token no longer works
    const refreshed = await athlete.client.auth.refreshSession()
    expect(refreshed.error).not.toBeNull()

    expect(await admin.uc.setAccountBlocked.execute(athlete.id, false)).toBe(false)
    const back = await anonClient().auth.signInWithPassword({ email: athlete.email, password: athlete.password })
    expect(back.error).toBeNull()
  })
})
