import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabasePlanRepository, PLAN_SELECT } from '../SupabasePlanRepository'
import type { PlanRow } from '../../types/PlanRow'

describe('SupabasePlanRepository', () => {
  it('fetches all plans ordered by name', async () => {
    const mockPlans: PlanRow[] = [
      { id: 'p-1', name: 'Upper Lower', user_id: 'u-1', created_at: '2026-01-01' },
    ]

    const mockOrder = vi.fn().mockResolvedValue({ data: mockPlans, error: null })
    // user_id, then is_template, then order
    const mockEq = vi.fn((): unknown => ({ eq: mockEq, order: mockOrder, is: (): unknown => ({ order: mockOrder }) }))
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq })
    const mockFrom = vi.fn().mockReturnValue({ select: mockSelect })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabasePlanRepository(mockClient)

    const result = await repo.findAll()

    expect(mockFrom).toHaveBeenCalledWith('plans')
    expect(mockEq).toHaveBeenCalledWith('user_id', 'test-user')
    // Library reads never include templates
    expect(mockEq).toHaveBeenCalledWith('is_template', false)
    expect(mockOrder).toHaveBeenCalledWith('name', { ascending: true })
    expect(result).toEqual([
      { id: 'p-1', name: 'Upper Lower', userId: 'u-1', isTemplate: false, createdAt: '2026-01-01', updatedAt: undefined },
    ])
  })

  it('saves a plan and returns mapped domain Plan', async () => {
    const mockCreated: PlanRow = { id: 'p-2', name: 'PPL', user_id: 'u-1' }

    const mockSingle = vi.fn().mockResolvedValue({ data: mockCreated, error: null })
    const mockSelect = vi.fn().mockReturnValue({ single: mockSingle })
    const mockInsert = vi.fn().mockReturnValue({ select: mockSelect })
    const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert })

    const mockClient = { from: mockFrom } as unknown as SupabaseClient
    const repo = new SupabasePlanRepository(mockClient)

    const result = await repo.save({ name: 'PPL', userId: 'u-1' })

    expect(mockInsert).toHaveBeenCalledWith({ name: 'PPL', user_id: 'u-1' })
    expect(result.id).toBe('p-2')
    expect(result.name).toBe('PPL')
  })
})

describe('SupabasePlanRepository — trainer support', () => {
  const setupFindAll = (rows: PlanRow[]) => {
    const order = vi.fn().mockResolvedValue({ data: rows, error: null })
    const eq = vi.fn((): unknown => ({ eq, order, is: (): unknown => ({ order }) }))
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const getUser = vi.fn()
    const client = { from, auth: { getUser } } as unknown as SupabaseClient
    return { repo: new SupabasePlanRepository(client), eq, select, getUser }
  }

  it('uses targetUserId instead of the authenticated user when provided', async () => {
    const { repo, eq, getUser } = setupFindAll([])
    await repo.findAll('client-1')
    expect(eq).toHaveBeenCalledWith('user_id', 'client-1')
    expect(getUser).not.toHaveBeenCalled()
  })

  it('selects the creator profile and maps createdBy / createdByName', async () => {
    const { repo, select } = setupFindAll([
      {
        id: 'p-1',
        name: 'Strength Block',
        user_id: 'client-1',
        created_by: 'trainer-1',
        creator: { full_name: 'Coach Alex', email: 'alex@example.com' },
      },
    ])
    const [plan] = await repo.findAll('client-1')
    expect(select).toHaveBeenCalledWith(PLAN_SELECT)
    expect(plan).toMatchObject({ userId: 'client-1', createdBy: 'trainer-1', createdByName: 'Coach Alex' })
  })

  it('a coach\'s view of a client lists personal plans only; the athlete\'s own list includes gym plans (P36.4a)', async () => {
    const make = () => {
      const order = vi.fn().mockResolvedValue({ data: [], error: null })
      const is = vi.fn((): unknown => ({ order }))
      const eq = vi.fn((): unknown => ({ eq, order, is }))
      const getUser = vi.fn().mockResolvedValue({ data: { user: { id: 'me' } }, error: null })
      const client = { from: () => ({ select: () => ({ eq }) }), auth: { getUser } } as unknown as SupabaseClient
      return { repo: new SupabasePlanRepository(client), is }
    }
    const coach = make()
    await coach.repo.findAll('client-1')
    expect(coach.is).toHaveBeenCalledWith('org_id', null)
    const athlete = make()
    await athlete.repo.findAll()
    expect(athlete.is).not.toHaveBeenCalled()
  })

  it('a gym\'s view of a member lists that gym\'s plans only, and saves into it (P36.4b)', async () => {
    const order = vi.fn().mockResolvedValue({ data: [], error: null })
    const is = vi.fn()
    const eq = vi.fn((): unknown => ({ eq, order, is }))
    const single = vi.fn().mockResolvedValue({ data: { id: 'p-9', name: 'Gym block', user_id: 'm1', org_id: 'o1' }, error: null })
    const insert = vi.fn().mockReturnValue({ select: () => ({ single }) })
    const client = { from: () => ({ select: () => ({ eq }), insert }) } as unknown as SupabaseClient
    const repo = new SupabasePlanRepository(client)
    await repo.findAll('m1', 'o1')
    expect(eq).toHaveBeenCalledWith('org_id', 'o1')
    expect(is).not.toHaveBeenCalled()
    const saved = await repo.save({ name: 'Gym block', userId: 'm1', orgId: 'o1' })
    expect(insert).toHaveBeenCalledWith({ name: 'Gym block', user_id: 'm1', org_id: 'o1' })
    expect(saved).toMatchObject({ orgId: 'o1' })
  })

  it('maps a gym plan\'s gym; a personal plan gets no gym fields (P36.4a)', async () => {
    const { repo } = setupFindAll([
      { id: 'p-1', name: 'Gym block', user_id: 'me', created_by: 'k', org_id: 'o1', organization: { name: 'Iron Gym' } },
      { id: 'p-2', name: 'Mine', user_id: 'me', created_by: 'me' },
    ])
    const [gym, mine] = await repo.findAll('client-1')
    expect(gym).toMatchObject({ orgId: 'o1', orgName: 'Iron Gym' })
    expect(mine).not.toHaveProperty('orgId')
    expect(PLAN_SELECT).toContain('organization:organizations!plans_org_id_fkey(name)')
  })

  it('scopes update and delete to targetUserId', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'p-1', name: 'X', user_id: 'client-1' }, error: null })
    const updateEq2 = vi.fn().mockReturnValue({ select: () => ({ single }) })
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 })
    const deleteEq2 = vi.fn().mockResolvedValue({ error: null })
    const deleteEq1 = vi.fn().mockReturnValue({ eq: deleteEq2 })
    const from = vi.fn().mockReturnValue({
      update: () => ({ eq: updateEq1 }),
      delete: () => ({ eq: deleteEq1 }),
    })
    const repo = new SupabasePlanRepository({ from } as unknown as SupabaseClient)

    await repo.update({ id: 'p-1', name: 'X', targetUserId: 'client-1' })
    expect(updateEq2).toHaveBeenCalledWith('user_id', 'client-1')

    await repo.delete('p-1', 'client-1')
    expect(deleteEq2).toHaveBeenCalledWith('user_id', 'client-1')
  })
})


describe('SupabasePlanRepository — templates (P18.2)', () => {
  it('lists only the signed-in trainer\'s templates', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{ id: 't-1', name: '12-wk Strength', user_id: 'test-user', created_by: 'test-user', is_template: true }],
      error: null,
    })
    const eq = vi.fn((): unknown => ({ eq, order, is: (): unknown => ({ order }) }))
    const from = vi.fn().mockReturnValue({ select: () => ({ eq }) })
    const repo = new SupabasePlanRepository({ from } as unknown as SupabaseClient)

    const [plan] = await repo.findTemplates()

    expect(eq).toHaveBeenCalledWith('user_id', 'test-user')
    expect(eq).toHaveBeenCalledWith('is_template', true)
    expect(plan).toMatchObject({ id: 't-1', isTemplate: true })
  })

  it('creates a template in the trainer\'s own account, even if a userId is passed', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 't-2', name: 'Block', user_id: 'test-user', is_template: true }, error: null })
    const insert = vi.fn().mockReturnValue({ select: () => ({ single }) })
    const repo = new SupabasePlanRepository({ from: () => ({ insert }) } as unknown as SupabaseClient)

    await repo.save({ name: 'Block', userId: 'client-1', isTemplate: true })

    expect(insert).toHaveBeenCalledWith({ name: 'Block', user_id: 'test-user', is_template: true })
  })

  it('clones a template plan to a client through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'new-plan', error: null })
    const repo = new SupabasePlanRepository({ rpc } as unknown as SupabaseClient)
    await expect(repo.cloneToClient('t-1', 'client-1')).resolves.toBe('new-plan')
    expect(rpc).toHaveBeenCalledWith('clone_plan_to_client', { p_plan_id: 't-1', p_client_id: 'client-1' })
  })

  it('surfaces clone errors', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Not one of your active clients' } })
    const repo = new SupabasePlanRepository({ rpc } as unknown as SupabaseClient)
    await expect(repo.cloneToClient('t-1', 'x')).rejects.toThrow('Not one of your active clients')
  })
})

describe('SupabasePlanRepository — gym templates (P36.5b)', () => {
  it('lists a gym\'s own templates: owner-less, in that gym', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ id: 't1', name: 'Gym 12-week', user_id: null, org_id: 'o1', is_template: true }], error: null })
    const eqTpl = vi.fn().mockReturnValue({ order })
    const eqOrg = vi.fn().mockReturnValue({ eq: eqTpl })
    const is = vi.fn().mockReturnValue({ eq: eqOrg })
    const client = { from: () => ({ select: () => ({ is }) }) } as unknown as SupabaseClient
    const [tpl] = await new SupabasePlanRepository(client).findTemplates('o1')
    expect(is).toHaveBeenCalledWith('user_id', null)
    expect(eqOrg).toHaveBeenCalledWith('org_id', 'o1')
    expect(eqTpl).toHaveBeenCalledWith('is_template', true)
    expect(tpl).toMatchObject({ id: 't1', isTemplate: true, orgId: 'o1' })
  })

  it('a gym template is saved with no owner; renaming and deleting target owner-less rows', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 't1', name: 'Gym 12-week', user_id: null, org_id: 'o1', is_template: true }, error: null })
    const insert = vi.fn().mockReturnValue({ select: () => ({ single }) })
    const updateIs = vi.fn().mockReturnValue({ select: () => ({ single }) })
    const deleteIs = vi.fn().mockResolvedValue({ error: null })
    const getUser = vi.fn()
    const client = {
      from: () => ({
        insert,
        update: () => ({ eq: () => ({ is: updateIs }) }),
        delete: () => ({ eq: () => ({ is: deleteIs }) }),
      }),
      auth: { getUser },
    } as unknown as SupabaseClient
    const repo = new SupabasePlanRepository(client)
    await repo.save({ name: 'Gym 12-week', isTemplate: true, orgId: 'o1' })
    expect(insert).toHaveBeenCalledWith({ name: 'Gym 12-week', user_id: null, is_template: true, org_id: 'o1' })
    await repo.update({ id: 't1', name: 'v2', targetUserId: null })
    expect(updateIs).toHaveBeenCalledWith('user_id', null)
    await repo.delete('t1', null)
    expect(deleteIs).toHaveBeenCalledWith('user_id', null)
    expect(getUser).not.toHaveBeenCalled()
  })

  it('assigns a gym template to a member through the gym RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'copy-1', error: null })
    const repo = new SupabasePlanRepository({ rpc } as unknown as SupabaseClient)
    await expect(repo.cloneToGymMember('t1', 'm1')).resolves.toBe('copy-1')
    expect(rpc).toHaveBeenCalledWith('clone_gym_plan_to_member', { p_plan_id: 't1', p_member_id: 'm1' })
  })
})

