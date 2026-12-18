import { describe, it, expect } from 'vitest'
import { attempt, createUser, logWorkout, makeAdmin, ownRoutine } from './harness'
import { summarizeGymActivity } from '@/presentation/utils/gymDashboard'

/** P36.7a: the gym dashboard. Staff read members' training; the owner renames and reads the log. */
describe('gym dashboard (P36.7a)', () => {
  it('staff see each member\'s training and the workouts waiting for feedback; only current members count', async () => {
    const admin = await createUser('DashAdmin')
    const owner = await createUser('DashOwner')
    const coach = await createUser('DashCoach')
    const ana = await createUser('DashAna')
    const bruno = await createUser('DashBruno')
    const leaver = await createUser('DashLeaver')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Dash Gym', ownerEmail: owner.email })
    await coach.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'coach')).code)
    const memberCode = (await owner.uc.createGymInvite.execute(gym.id, 'member')).code
    for (const m of [ana, bruno, leaver]) await m.uc.joinGym.execute(memberCode)

    const routine = await ownRoutine(ana)
    const recent = await logWorkout(ana, routine, { startedAt: new Date(Date.now() - 2 * 86_400_000) })
    await logWorkout(ana, routine, { startedAt: new Date(Date.now() - 20 * 86_400_000) })
    await logWorkout(leaver, await ownRoutine(leaver))
    await leaver.uc.leaveGym.execute(gym.id)

    const activity = await coach.uc.getGymMemberActivity.execute(gym.id)
    expect(activity.map((a) => a.userId).sort()).toEqual([ana.id, bruno.id].sort())
    expect(activity.find((a) => a.userId === ana.id)).toMatchObject({ workouts7d: 1, workouts30d: 2 })
    expect(activity.find((a) => a.userId === bruno.id)).toMatchObject({ lastWorkoutAt: null, workouts7d: 0 })
    expect(summarizeGymActivity(activity)).toMatchObject({ members: 2, workoutsThisWeek: 1, activeThisWeek: 1 })

    // Needs feedback: the current members' recent unreviewed workouts; a review clears it
    const pending = await coach.uc.getPendingReviews.forAthletes(activity.map((a) => a.userId))
    expect(pending.map((p) => p.sessionId)).toEqual([recent.id])
    await owner.uc.reviewClientSession.execute({ sessionId: recent.id, feedback: 'Nice', reviewed: true })
    expect(await coach.uc.getPendingReviews.forAthletes(activity.map((a) => a.userId))).toEqual([])

    // Members and outsiders can't read it
    expect((await attempt(() => ana.uc.getGymMemberActivity.execute(gym.id)))?.message).toMatch(/Only the gym staff/)
    expect((await attempt(() => leaver.uc.getGymMemberActivity.execute(gym.id)))?.message).toMatch(/Only the gym staff/)
  })

  it('the owner renames the gym and reads the log; coaches cannot', async () => {
    const admin = await createUser('LogAdmin')
    const owner = await createUser('LogOwner')
    const coach = await createUser('LogCoach')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Log Gym', ownerEmail: owner.email })
    await coach.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'coach')).code)

    expect((await attempt(() => coach.uc.renameGym.execute(gym.id, 'Coach Gym')))?.message).toMatch(/Only the gym owner/)
    expect((await attempt(() => owner.uc.renameGym.execute(gym.id, '  ')))).toMatchObject({ code: 'gymNameRequired' })
    expect(await owner.uc.renameGym.execute(gym.id, ' Log Gym Centro ')).toMatchObject({ id: gym.id, name: 'Log Gym Centro' })
    expect((await coach.uc.getMyOrganizations.execute()).find((m) => m.organization.id === gym.id)?.organization.name).toBe('Log Gym Centro')

    const log = await owner.uc.getGymActionLog.execute(gym.id)
    expect(log.map((a) => a.action)).toEqual(['rename', 'join', 'create_invite', 'set_owner', 'create_gym'])
    expect(log[0]).toMatchObject({ detail: 'Log Gym Centro', actorName: expect.any(String) })
    expect(log[2]).toMatchObject({ detail: 'coach' })
    // The app admin was never in the gym: no name
    expect(log.find((a) => a.action === 'create_gym')?.actorName).toBeNull()
    expect((await attempt(() => coach.uc.getGymActionLog.execute(gym.id)))?.message).toMatch(/Only the gym owner/)
  })
})
