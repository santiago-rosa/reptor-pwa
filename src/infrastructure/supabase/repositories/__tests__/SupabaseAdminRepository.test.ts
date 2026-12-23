import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseAdminRepository } from '../SupabaseAdminRepository'
import type { LinkTreeRowDto } from '../../types/AdminRow'

const base: LinkTreeRowDto = {
  kind: 'coach_client', link_id: 'l1', org_id: null, org_name: null,
  coach_id: 'k1', coach_email: 'k@x.test', coach_name: 'Kim',
  person_id: 'c1', person_email: 'c@x.test', person_name: null,
  invite_email: null, linked_on: '2026-12-01T10:00:00Z',
  person_is_trainer: false, person_trainer_revoked: false, person_blocked: true, person_is_admin: false,
}

const repoReturning = (data: unknown, error: unknown = null) => {
  const rpc = vi.fn().mockResolvedValue({ data, error })
  return { rpc, repo: new SupabaseAdminRepository({ rpc } as unknown as SupabaseClient) }
}

describe('SupabaseAdminRepository.listLinkTree (P39.1)', () => {
  it('maps link rows to the org chart entities', async () => {
    const { rpc, repo } = repoReturning([
      base,
      { ...base, kind: 'gym', link_id: null, coach_id: null, person_id: null, org_id: 'o1', org_name: 'Iron Gym' },
      { ...base, kind: 'pending_invite', person_id: null, invite_email: null },
    ])
    const [link, gym, invite] = await repo.listLinkTree()
    expect(rpc).toHaveBeenCalledWith('admin_list_link_tree')
    expect(link).toEqual({
      kind: 'coach_client', linkId: 'l1', org: null,
      coach: { id: 'k1', email: 'k@x.test', fullName: 'Kim' },
      person: { id: 'c1', email: 'c@x.test', fullName: null, isTrainer: false, trainerRevoked: false, blocked: true, isAdmin: false },
      inviteEmail: null, linkedOn: '2026-12-01T10:00:00Z',
    })
    expect(gym).toMatchObject({ kind: 'gym', org: { id: 'o1', name: 'Iron Gym' }, coach: null, person: null })
    expect(invite).toMatchObject({ kind: 'pending_invite', person: null, inviteEmail: null })
  })

  it('refuses an unknown kind instead of drawing it wrongly', async () => {
    const { repo } = repoReturning([{ ...base, kind: 'cousin' }])
    await expect(repo.listLinkTree()).rejects.toThrow('unexpected kind cousin')
  })

  it('passes the database refusal on', async () => {
    const { repo } = repoReturning(null, { message: 'Not allowed' })
    await expect(repo.listLinkTree()).rejects.toThrow('Failed to fetch the org chart: Not allowed')
  })
})

describe('SupabaseAdminRepository.listLinkTree admin flag (P39.4)', () => {
  it('reads person_is_admin, and treats a missing one as false', async () => {
    const { repo } = repoReturning([{ ...base, person_is_admin: true }, { ...base, person_is_admin: undefined }])
    const [admin, older] = await repo.listLinkTree()
    expect(admin?.person?.isAdmin).toBe(true)
    expect(older?.person?.isAdmin).toBe(false)
  })
})
