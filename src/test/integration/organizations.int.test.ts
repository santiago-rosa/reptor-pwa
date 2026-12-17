import { describe, it, expect } from 'vitest'
import { attempt, createUser, makeAdmin } from './harness'

/** P36.1: only the app admin creates gyms and links their owners, by email. */
describe('gym foundation (P36.1)', () => {
  it('the admin creates a gym for an owner who needn\'t be a coach; the owner sees it', async () => {
    const admin = await createUser('GymAdmin')
    const owner = await createUser('GymOwner')
    await makeAdmin(admin)

    const gym = await admin.uc.createOrganization.execute({ name: '  Iron Gym ', ownerEmail: owner.email.toUpperCase() })
    expect(gym).toMatchObject({ name: 'Iron Gym', logoPath: null })
    expect(await owner.uc.getMyOrganizations.execute()).toEqual([expect.objectContaining({ organization: gym, role: 'owner' })])

    const listed = (await admin.uc.listOrganizations.execute()).find((o) => o.id === gym.id)
    expect(listed).toMatchObject({ name: 'Iron Gym', owner: { id: owner.id, email: owner.email }, coaches: 0, members: 0 })

    // One owned gym per account
    const box = await admin.uc.createOrganization.execute({ name: 'Box Gym', ownerEmail: null })
    expect((await attempt(() => admin.uc.setOrganizationOwner.execute(box.id, owner.email)))?.message).toMatch(/already owns a gym/)
    expect((await attempt(() => admin.uc.setOrganizationOwner.execute(box.id, 'nobody@test.local')))?.message).toMatch(/No account with that email/)
  })

  it('changing the owner keeps the previous one as a coach', async () => {
    const admin = await createUser('GymAdmin2')
    const first = await createUser('FirstOwner')
    const second = await createUser('SecondOwner')
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Hand-over Gym', ownerEmail: null })
    expect((await admin.uc.listOrganizations.execute()).find((o) => o.id === gym.id)?.owner).toBeNull()

    await admin.uc.setOrganizationOwner.execute(gym.id, first.email)
    await admin.uc.setOrganizationOwner.execute(gym.id, second.email)
    expect((await first.uc.getMyOrganizations.execute())[0]?.role).toBe('coach')
    expect((await second.uc.getMyOrganizations.execute())[0]?.role).toBe('owner')
    expect((await admin.uc.listOrganizations.execute()).find((o) => o.id === gym.id)).toMatchObject({ owner: { id: second.id }, coaches: 1 })
  })

  it('nobody but the admin creates or lists gyms, strangers see nothing, nobody writes directly', async () => {
    const admin = await createUser('GymAdmin3')
    const owner = await createUser('GymOwner3', { trainer: true })
    const stranger = await createUser('GymStranger', { trainer: true })
    await makeAdmin(admin)
    const gym = await admin.uc.createOrganization.execute({ name: 'Private Gym', ownerEmail: owner.email })

    expect((await attempt(() => owner.uc.createOrganization.execute({ name: 'Mine', ownerEmail: null })))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => owner.uc.listOrganizations.execute()))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => owner.uc.setOrganizationOwner.execute(gym.id, stranger.email)))?.message).toMatch(/Not allowed/)

    expect(await stranger.uc.getMyOrganizations.execute()).toEqual([])
    expect((await stranger.client.from('organizations').select('id').eq('id', gym.id)).data).toEqual([])
    expect((await stranger.client.from('organizations').insert({ name: 'Fake' })).error?.code).toBe('42501')
    expect((await owner.client.from('organization_members').insert({ org_id: gym.id, user_id: stranger.id, role: 'coach' })).error?.code).toBe('42501')
    expect((await owner.client.from('organizations').update({ name: 'Renamed' }).eq('id', gym.id)).error?.code).toBe('42501')
  })
})
