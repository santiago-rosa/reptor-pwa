import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, logWorkout, makeAdmin, ownRoutine } from './harness'

/** P36.6: a gym's staff read a member's workouts and leave feedback; ex-members are read-only. */
describe('gym workouts and feedback (P36.6)', () => {
  it('a gym coach reads a member\'s workouts and leaves feedback; after leaving, read-only; personal coaching unchanged', async () => {
    const admin = await createUser('WkAdmin')
    const owner = await createUser('WkOwner')
    const coach = await createUser('WkCoach')
    const personalCoach = await createUser('WkPersonal', { trainer: true })
    const stranger = await createUser('WkStranger', { trainer: true })
    const member = await createUser('WkAna')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Workout Gym', ownerEmail: owner.email })
    await coach.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'coach')).code)
    await member.uc.joinGym.execute((await owner.uc.createGymInvite.execute(gym.id, 'member')).code)
    await linkByEmail(personalCoach, member)

    const session = await logWorkout(member, await ownRoutine(member))

    // The gym coach sees it, with its sets, and leaves feedback
    const history = await coach.uc.getWorkoutHistory.execute(member.id)
    expect(history.map((s) => s.id)).toContain(session.id)
    expect((await coach.uc.getWorkoutSession.execute(session.id, member.id))?.exercises.length).toBeGreaterThan(0)
    const review = await coach.uc.reviewClientSession.execute({ sessionId: session.id, feedback: 'Solid session', reviewed: true })
    expect(review).toMatchObject({ trainerFeedback: 'Solid session', reviewedBy: coach.id })

    // The member reads it; a stranger sees nothing
    expect((await member.uc.getWorkoutSession.execute(session.id))?.trainerFeedback).toBe('Solid session')
    expect(await stranger.uc.getWorkoutHistory.execute(member.id)).toEqual([])

    // The personal coach is unaffected
    expect((await personalCoach.uc.getWorkoutHistory.execute(member.id)).map((s) => s.id)).toContain(session.id)

    // The member leaves: the earlier workout stays readable but no more feedback; a later one is hidden
    await member.uc.leaveGym.execute(gym.id)
    const later = await logWorkout(member, await ownRoutine(member, 'After leaving'))
    const seen = (await coach.uc.getWorkoutHistory.execute(member.id)).map((s) => s.id)
    expect(seen).toContain(session.id)
    expect(seen).not.toContain(later.id)
    expect((await attempt(() => coach.uc.reviewClientSession.execute({ sessionId: session.id, feedback: 'Late', reviewed: true })))?.message).toMatch(/Workout not found/)
  })
})
