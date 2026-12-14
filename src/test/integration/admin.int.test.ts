import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, logWorkout, makeAdmin, ownRoutine } from './harness'

/** P33.1: only a listed admin opens admin mode; the database refuses everyone else. */
describe('admin mode foundation (P33.1)', () => {
  it('the admin sees the whole app in numbers; coaches and athletes are refused', async () => {
    const admin = await createUser('Admin')
    const coach = await createUser('AdminCoach', { trainer: true })
    const client = await createUser('AdminClient')
    await linkByEmail(coach, client)
    await logWorkout(client, await ownRoutine(client))
    await makeAdmin(admin)

    expect(await admin.uc.checkAdminAccess.execute()).toBe(true)
    expect(await coach.uc.checkAdminAccess.execute()).toBe(false)
    expect(await client.uc.checkAdminAccess.execute()).toBe(false)

    const overview = await admin.uc.getAdminOverview.execute()
    expect(overview.totalUsers).toBeGreaterThanOrEqual(3)
    expect(overview.totalCoaches).toBeGreaterThanOrEqual(1)
    expect(overview.activeLinks).toBeGreaterThanOrEqual(1)
    expect(overview.workoutsLast7Days).toBeGreaterThanOrEqual(1)
    expect(overview.activeAthletesLast7Days).toBeGreaterThanOrEqual(1)

    expect((await attempt(() => coach.uc.getAdminOverview.execute()))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => client.uc.getAdminOverview.execute()))?.message).toMatch(/Not allowed/)
  })

  it('nobody can read or join the admin list through the API, not even an admin', async () => {
    const admin = await createUser('AdminList')
    const user = await createUser('Climber')
    await makeAdmin(admin)

    const read = await admin.client.from('app_admins').select('*')
    expect(read.error?.code).toBe('42501')
    const join = await user.client.from('app_admins').insert({ user_id: user.id })
    expect(join.error?.code).toBe('42501')
    expect(await user.uc.checkAdminAccess.execute()).toBe(false)
  })
})

/** P33.2: the coaches overview, as the admin reads it. */
describe('admin coaches overview (P33.2)', () => {
  it('lists each coach with clients, pending invites and last coaching activity; nobody else can', async () => {
    const admin = await createUser('CoachesAdmin')
    const coach = await createUser('OverviewCoach', { trainer: true })
    const client = await createUser('OverviewClient')
    const athlete = await createUser('OverviewAthlete')
    await makeAdmin(admin)
    await linkByEmail(coach, client)
    await coach.uc.inviteClient.execute('not-yet-signed-up@test.local')

    const find = async () => (await admin.uc.listAdminCoaches.execute()).find((c) => c.id === coach.id)

    // The coach's own training is not coaching work
    await ownRoutine(coach, 'My own day')
    const before = await find()
    expect(before).toMatchObject({ email: coach.email, fullName: coach.fullName, activeClients: 1, pendingInvites: 1, lastActivityAt: null })
    expect(before?.signedUpAt).toBeTruthy()

    // A routine written for the client, then feedback on the client's workout
    const forClient = await coach.uc.createRoutine.execute({ name: 'For you', userId: client.id, exercises: [] })
    const afterRoutine = await find()
    expect(afterRoutine?.lastActivityAt).not.toBeNull()
    const session = await logWorkout(client, forClient)
    await coach.uc.reviewClientSession.execute({ sessionId: session.id, feedback: 'Strong work', reviewed: true })
    const afterReview = await find()
    expect(Date.parse(afterReview!.lastActivityAt!)).toBeGreaterThanOrEqual(Date.parse(afterRoutine!.lastActivityAt!))

    const ids = (await admin.uc.listAdminCoaches.execute()).map((c) => c.id)
    expect(ids).not.toContain(athlete.id)
    expect(ids).not.toContain(client.id)

    expect((await attempt(() => coach.uc.listAdminCoaches.execute()))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => athlete.uc.listAdminCoaches.execute()))?.message).toMatch(/Not allowed/)
  })
})

/** P33.3: one coach's detail, as the admin reads it. */
describe('admin coach detail (P33.3)', () => {
  it('shows the coach\'s numbers and active clients with their training; nobody else can read it', async () => {
    const admin = await createUser('DetailAdmin')
    const coach = await createUser('DetailCoach', { trainer: true })
    const busy = await createUser('BusyClient')
    const idle = await createUser('IdleClient')
    await makeAdmin(admin)
    await linkByEmail(coach, busy)
    await linkByEmail(coach, idle)

    await coach.uc.createPlan.execute({ name: 'Busy block', userId: busy.id })
    const forBusy = await coach.uc.createRoutine.execute({ name: 'Busy day', userId: busy.id, exercises: [] })
    const session = await logWorkout(busy, forBusy)
    await logWorkout(busy, forBusy, { startedAt: new Date(Date.now() - 40 * 86_400_000) })
    await coach.uc.reviewClientSession.execute({ sessionId: session.id, feedback: 'Good', reviewed: true })

    const detail = await admin.uc.getAdminCoachDetail.execute(coach.id)
    expect(detail?.coach).toMatchObject({
      id: coach.id,
      email: coach.email,
      isTrainer: true,
      activeClients: 2,
      clientPlans: 1,
      templates: 0,
      planEditsLast30Days: 2,
      feedbackLast30Days: 1,
    })
    expect(detail?.coach.lastActivityAt).not.toBeNull()
    const byId = new Map(detail?.clients.map((c) => [c.id, c]))
    expect(byId.size).toBe(2)
    expect(byId.get(busy.id)).toMatchObject({ email: busy.email, workoutsLast30Days: 1 })
    expect(Date.parse(byId.get(busy.id)!.lastWorkoutAt!)).toBe(new Date(session.startedAt).getTime())
    expect(byId.get(idle.id)).toMatchObject({ workoutsLast30Days: 0, lastWorkoutAt: null })
    expect(byId.get(idle.id)?.linkedSince).toBeTruthy()

    expect(await admin.uc.getAdminCoachDetail.execute(crypto.randomUUID())).toBeNull()
    expect((await attempt(() => coach.uc.getAdminCoachDetail.execute(coach.id)))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => busy.uc.getAdminCoachDetail.execute(coach.id)))?.message).toMatch(/Not allowed/)
  })
})

/** P33.4: payment status, set by the admin only; a coach reads their own status, never the note. */
describe('admin payment status (P33.4)', () => {
  it('the admin records and lists payments; a coach sees their own status and cannot change it', async () => {
    const admin = await createUser('PayAdmin')
    const coach = await createUser('PayCoach', { trainer: true })
    const other = await createUser('OtherPayCoach', { trainer: true })
    await makeAdmin(admin)

    const saved = await admin.uc.setCoachSubscription.execute({
      coachId: coach.id, plan: ' Monthly ', status: 'active', paidUntil: '2026-12-31', note: 'Bank transfer',
    })
    expect(saved).toMatchObject({ coachId: coach.id, plan: 'Monthly', status: 'active', paidUntil: '2026-12-31', note: 'Bank transfer' })
    const listed = (await admin.uc.listCoachSubscriptions.execute()).find((s) => s.coachId === coach.id)
    expect(listed).toMatchObject({ status: 'active', note: 'Bank transfer' })

    // The coach reads their own plan, status and date, not the note
    const own = await coach.client.from('coach_subscriptions').select('plan, status, paid_until')
    expect(own.data).toEqual([{ plan: 'Monthly', status: 'active', paid_until: '2026-12-31' }])
    expect((await coach.client.from('coach_subscriptions').select('note')).error?.code).toBe('42501')
    expect((await other.client.from('coach_subscriptions').select('status')).data).toEqual([])

    // ...and cannot change it, directly or through the admin RPC
    const update = await coach.client.from('coach_subscriptions').update({ paid_until: '2099-01-01' }).eq('coach_id', coach.id)
    expect(update.error?.code).toBe('42501')
    const viaRpc = await attempt(() =>
      coach.uc.setCoachSubscription.execute({ coachId: coach.id, plan: null, status: 'active', paidUntil: '2099-01-01', note: null })
    )
    expect(viaRpc?.message).toMatch(/Not allowed/)
    expect((await attempt(() => coach.uc.listCoachSubscriptions.execute()))?.message).toMatch(/Not allowed/)
    const after = await admin.uc.listCoachSubscriptions.execute()
    expect(after.find((s) => s.coachId === coach.id)?.paidUntil).toBe('2026-12-31')
  })
})
