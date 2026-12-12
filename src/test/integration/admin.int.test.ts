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
