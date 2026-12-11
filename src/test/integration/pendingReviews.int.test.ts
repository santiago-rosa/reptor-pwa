import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, logWorkout, ownRoutine, type TestUser } from './harness'

const DAY = 86_400_000
const pendingFor = async (coach: TestUser) =>
  (await coach.uc.getPendingReviews.execute(await coach.uc.getMyClients.execute())).map((p) => p.sessionId)

/** P30.2: the coach's "needs your feedback" list, one query over the active clients' workouts. */
describe('pending feedback (P30.2)', () => {
  it("lists active clients' recent unreviewed workouts, newest first, and drops reviewed ones", async () => {
    const coach = await createUser('PendCoach', { trainer: true })
    const ana = await createUser('PendAna')
    const ben = await createUser('PendBen')
    const exClient = await createUser('PendEx')
    await linkByEmail(coach, ana)
    await linkByEmail(coach, ben)
    const exLink = await linkByEmail(coach, exClient)

    const anaToday = await logWorkout(ana, await ownRoutine(ana), { startedAt: new Date(Date.now() - 2 * 3_600_000) })
    const anaOld = await logWorkout(ana, await ownRoutine(ana, 'Old'), { startedAt: new Date(Date.now() - 20 * DAY) })
    const benYesterday = await logWorkout(ben, await ownRoutine(ben), { startedAt: new Date(Date.now() - DAY) })
    const exWorkout = await logWorkout(exClient, await ownRoutine(exClient), { startedAt: new Date(Date.now() - 3_600_000) })
    // A workout still in progress isn't waiting for feedback
    const live = ben.uc.startSession.execute({ routine: await ownRoutine(ben, 'Live'), userId: ben.id })
    await ben.repos.sessions.save(live)

    // The ex-client's workout disappears once the link ends (the ex-coach can still read it, ADR 15)
    await exClient.uc.archiveLink.execute(exLink.id)
    expect(await coach.uc.getWorkoutSession.execute(exWorkout.id, exClient.id)).not.toBeNull()

    const pending = await pendingFor(coach)
    expect(pending).toEqual([anaToday.id, benYesterday.id])
    expect(pending).not.toContain(anaOld.id)
    expect(pending).not.toContain(live.id)

    const [first] = await coach.uc.getPendingReviews.execute(await coach.uc.getMyClients.execute())
    expect(first).toMatchObject({ sessionId: anaToday.id, clientId: ana.id })

    // Reviewing removes it; feedback without the reviewed mark keeps it pending
    await coach.uc.reviewClientSession.execute({ sessionId: benYesterday.id, feedback: null, reviewed: true })
    await coach.uc.reviewClientSession.execute({ sessionId: anaToday.id, feedback: 'Nice', reviewed: false })
    expect(await pendingFor(coach)).toEqual([anaToday.id])
  })

  it("a co-coach's review clears it for every coach (one review per workout), and strangers see nothing", async () => {
    const coach = await createUser('PendCoachA', { trainer: true })
    const coCoach = await createUser('PendCoachB', { trainer: true })
    const stranger = await createUser('PendStranger', { trainer: true })
    const client = await createUser('PendShared')
    await linkByEmail(coach, client)
    await linkByEmail(coCoach, client)
    const workout = await logWorkout(client, await ownRoutine(client))

    expect(await pendingFor(coach)).toEqual([workout.id])
    expect(await pendingFor(coCoach)).toEqual([workout.id])
    // RLS: asking about someone else's client returns nothing
    expect(await stranger.repos.sessions.findAwaitingReview([client.id], new Date(Date.now() - DAY))).toEqual([])

    await coCoach.uc.reviewClientSession.execute({ sessionId: workout.id, feedback: 'Solid', reviewed: true })
    expect(await pendingFor(coach)).toEqual([])
  })
})
