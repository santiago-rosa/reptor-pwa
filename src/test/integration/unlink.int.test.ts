import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByCode, linkByEmail, logWorkout, ownRoutine } from './harness'

const HOUR = 3_600_000

describe('unlink and re-link (P18.4)', () => {
  it('hides coach items from the client, limits the archived coach, and restores everything on re-link', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    const link = await linkByEmail(coach, client)

    const kept = await coach.uc.createPlan.execute({ name: 'Kept Plan', userId: client.id })
    const dropped = await coach.uc.createPlan.execute({ name: 'Dropped Plan', userId: client.id })
    const routine = await ownRoutine(client, 'Client Routine', 1)
    const before = await logWorkout(client, routine, { startedAt: new Date(Date.now() - 2 * HOUR) })

    const archived = await client.uc.archiveLink.execute(link.id)
    const endedAt = new Date(archived.endedAt as string)

    // The client no longer sees the coach's plans
    expect((await client.uc.getAllPlans.execute()).map((p) => p.name)).toEqual([])

    // A session logged after the unlink
    const during = await logWorkout(client, routine, { startedAt: new Date(endedAt.getTime() + 60_000) })

    // The archived coach: history only before ended_at, own plans read and delete only
    expect((await coach.uc.getWorkoutHistory.execute(client.id)).map((s) => s.id)).toEqual([before.id])
    expect(await coach.repos.sessions.findById(during.id, client.id)).toBeNull()
    expect((await coach.uc.getAllPlans.execute(client.id)).map((p) => p.name).sort()).toEqual(['Dropped Plan', 'Kept Plan'])
    expect(await coach.uc.getAllRoutines.execute(client.id)).toEqual([]) // the client's own routine is no longer visible
    expect(await attempt(() => coach.uc.updatePlan.execute({ id: kept.id, name: 'X', targetUserId: client.id }))).not.toBeNull()
    expect(await attempt(() => coach.uc.createPlan.execute({ name: 'New', userId: client.id }))).not.toBeNull()
    expect(await coach.uc.getClientStats.execute()).toEqual([])
    await coach.uc.deletePlan.execute(dropped.id, client.id)
    expect((await coach.uc.getAllPlans.execute(client.id)).map((p) => p.name)).toEqual(['Kept Plan'])

    // Re-link: the coach's remaining plan is back for the client, and the coach sees the gap
    await linkByCode(coach, client)
    expect(await client.uc.getAllPlans.execute()).toMatchObject([{ id: kept.id, name: 'Kept Plan', createdByName: 'Coach Tester' }])
    expect((await coach.uc.getWorkoutHistory.execute(client.id)).map((s) => s.id)).toEqual([during.id, before.id])
    await coach.uc.updatePlan.execute({ id: kept.id, name: 'Kept Plan v2', targetUserId: client.id })
  })

  it('the coach can also be the one who unlinks', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    const link = await linkByEmail(coach, client)

    expect(await coach.uc.archiveLink.execute(link.id)).toMatchObject({ status: 'archived' })
    expect(await client.uc.getMyTrainers.execute()).toMatchObject([{ status: 'archived' }])
    // Archiving twice, or by a stranger, is refused
    expect(await attempt(() => client.uc.archiveLink.execute(link.id))).not.toBeNull()
    const stranger = await createUser('Stranger')
    expect(await attempt(() => stranger.uc.archiveLink.execute(link.id))).not.toBeNull()
  })
})
