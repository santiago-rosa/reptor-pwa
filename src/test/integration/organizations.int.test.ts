import { describe, it, expect } from 'vitest'
import { attempt, createUser, makeAdmin } from './harness'

/** P36.1: only accounts the admin allows create a gym; the creator is its owner. */
describe('gym foundation (P36.1)', () => {
  it('the admin allows an account, it creates its gym and owns it; one gym per owner', async () => {
    const admin = await createUser('GymAdmin')
    const owner = await createUser('GymOwner', { trainer: true })
    await makeAdmin(admin)

    expect(await owner.uc.canCreateOrganization.execute()).toBe(false)
    expect((await attempt(() => owner.uc.createOrganization.execute('Iron Gym')))?.message).toMatch(/Not allowed to create a gym/)

    expect(await admin.uc.setGymCreator.execute(owner.id, true)).toBe(true)
    expect(await owner.uc.canCreateOrganization.execute()).toBe(true)

    const gym = await owner.uc.createOrganization.execute('  Iron Gym ')
    expect(gym).toMatchObject({ name: 'Iron Gym', logoPath: null })
    expect(await owner.uc.getMyOrganizations.execute()).toEqual([
      expect.objectContaining({ organization: gym, role: 'owner' }),
    ])
    expect(await owner.uc.canCreateOrganization.execute()).toBe(false)
    expect((await attempt(() => owner.uc.createOrganization.execute('Second')))?.message).toMatch(/already own a gym/)

    expect(await admin.uc.getGymStatus.execute(owner.id)).toEqual({ canCreate: true, ownedOrgId: gym.id, ownedOrgName: 'Iron Gym' })
    expect(await admin.uc.setGymCreator.execute(owner.id, false)).toBe(false)
    expect((await admin.uc.getGymStatus.execute(owner.id)).ownedOrgName).toBe('Iron Gym')
  })

  it('strangers see nothing, nobody writes gyms directly, and only the admin grants', async () => {
    const admin = await createUser('GymAdmin2')
    const owner = await createUser('GymOwner2')
    const stranger = await createUser('GymStranger', { trainer: true })
    await makeAdmin(admin)
    await admin.uc.setGymCreator.execute(owner.id, true)
    const gym = await owner.uc.createOrganization.execute('Box Gym')

    expect(await stranger.uc.getMyOrganizations.execute()).toEqual([])
    expect((await stranger.client.from('organizations').select('id').eq('id', gym.id)).data).toEqual([])
    expect((await stranger.client.from('organization_members').select('user_id').eq('org_id', gym.id)).data).toEqual([])

    expect((await stranger.client.from('organizations').insert({ name: 'Fake' })).error?.code).toBe('42501')
    expect((await owner.client.from('organization_members').insert({ org_id: gym.id, user_id: stranger.id, role: 'coach' })).error?.code).toBe('42501')
    expect((await owner.client.from('organizations').update({ name: 'Renamed' }).eq('id', gym.id)).error?.code).toBe('42501')

    expect((await attempt(() => stranger.uc.setGymCreator.execute(stranger.id, true)))?.message).toMatch(/Not allowed/)
    expect((await attempt(() => owner.uc.getGymStatus.execute(owner.id)))?.message).toMatch(/Not allowed/)
  })
})
