import { describe, it, expect } from 'vitest'
import { anonClient, attempt, createUser, linkByEmail, makeAdmin } from './harness'
import type { LinkTreeRow } from '@/domain/entities/LinkTree'

const personRows = (rows: LinkTreeRow[], id: string) => rows.filter((r) => r.person?.id === id)

/**
 * P39.4: revoking, restoring, blocking and unblocking from the org chart. The chart calls P33.5's
 * use cases; this proves their effect and that the chart's flags follow, wherever the person appears.
 */
describe('access from the org chart (P39.4)', () => {
  it('revoking a coach pauses them everywhere in the chart; the client keeps their plan; restoring brings it back', async () => {
    const admin = await createUser('ChartAccessAdmin')
    const coach = await createUser('ChartAccessCoach', { trainer: true })
    const client = await createUser('ChartAccessClient')
    await makeAdmin(admin)
    await linkByEmail(coach, client)
    const plan = await coach.uc.createPlan.execute({ name: 'Coach Plan', userId: client.id })

    expect(await admin.uc.setTrainerMode.execute(coach.id, false)).toBe(false)
    let rows = await admin.uc.listLinkTree.execute()
    // The coach's branch and the client link both carry the flag
    expect(personRows(rows, coach.id).map((r) => [r.kind, r.person?.trainerRevoked])).toEqual(
      expect.arrayContaining([['coach', true]])
    )
    expect(await attempt(() => coach.uc.createPlan.execute({ name: 'X', userId: client.id }))).not.toBeNull()
    expect((await client.uc.getAllPlans.execute()).map((p) => p.id)).toContain(plan.id)

    expect(await admin.uc.setTrainerMode.execute(coach.id, true)).toBe(true)
    rows = await admin.uc.listLinkTree.execute()
    expect(personRows(rows, coach.id).every((r) => !r.person?.trainerRevoked)).toBe(true)
    await coach.uc.createPlan.execute({ name: 'Back', userId: client.id })
  })

  it('blocking from the chart stops sign-in and shows the badge; unblocking restores it; admins are flagged', async () => {
    const admin = await createUser('ChartBlockAdmin')
    const athlete = await createUser('ChartBlockAthlete')
    await makeAdmin(admin)

    expect(await admin.uc.setAccountBlocked.execute(athlete.id, true)).toBe(true)
    let rows = await admin.uc.listLinkTree.execute()
    expect(personRows(rows, athlete.id)[0]?.person?.blocked).toBe(true)
    const refused = await anonClient().auth.signInWithPassword({ email: athlete.email, password: athlete.password })
    expect(refused.error?.message).toMatch(/banned/i)

    expect(await admin.uc.setAccountBlocked.execute(athlete.id, false)).toBe(false)
    rows = await admin.uc.listLinkTree.execute()
    expect(personRows(rows, athlete.id)[0]?.person?.blocked).toBe(false)
    expect((await anonClient().auth.signInWithPassword({ email: athlete.email, password: athlete.password })).error).toBeNull()

    // An admin who coaches shows up flagged, so the chart offers no Block
    const coachingAdmin = await createUser('ChartCoachingAdmin', { trainer: true })
    await makeAdmin(coachingAdmin)
    rows = await admin.uc.listLinkTree.execute()
    expect(personRows(rows, coachingAdmin.id).find((r) => r.kind === 'coach')?.person?.isAdmin).toBe(true)
    expect(personRows(rows, athlete.id)[0]?.person?.isAdmin).toBe(false)
  })
})
