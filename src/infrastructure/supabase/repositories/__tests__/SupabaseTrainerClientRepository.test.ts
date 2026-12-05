import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseTrainerClientRepository, TRAINER_CLIENT_SELECT } from '../SupabaseTrainerClientRepository'
import type { TrainerClientRow } from '../../types/TrainerClientRow'

const row: TrainerClientRow = {
  id: 'tc-1',
  trainer_id: 'test-user',
  client_id: 'c-1',
  invite_email: 'client@example.com',
  invite_code: 'ABC123DEF456',
  status: 'active',
  created_at: '2026-01-01',
  trainer: { full_name: 'Coach Alex', email: 'alex@example.com' },
  client: { full_name: null, email: 'client@example.com' },
}

const setup = (result: { data: TrainerClientRow[] | null; error: { message: string } | null }) => {
  const order = vi.fn().mockResolvedValue(result)
  const eq = vi.fn().mockReturnValue({ order })
  const select = vi.fn().mockReturnValue({ eq })
  const from = vi.fn().mockReturnValue({ select })
  return { repo: new SupabaseTrainerClientRepository({ from } as unknown as SupabaseClient), from, select, eq, order }
}

describe('SupabaseTrainerClientRepository', () => {
  it('getClientsForTrainer filters by trainer_id and maps embedded profiles', async () => {
    const { repo, from, select, eq, order } = setup({ data: [row], error: null })

    const result = await repo.getClientsForTrainer()

    expect(from).toHaveBeenCalledWith('trainer_clients')
    expect(select).toHaveBeenCalledWith(TRAINER_CLIENT_SELECT)
    expect(eq).toHaveBeenCalledWith('trainer_id', 'test-user')
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result).toEqual([
      {
        id: 'tc-1',
        trainerId: 'test-user',
        trainerName: 'Coach Alex',
        trainerEmail: 'alex@example.com',
        clientId: 'c-1',
        clientName: null,
        clientEmail: 'client@example.com',
        inviteEmail: 'client@example.com',
        inviteCode: 'ABC123DEF456',
        status: 'active',
        endedAt: null,
        createdAt: '2026-01-01',
        updatedAt: undefined,
      },
    ])
  })

  it('getTrainersForClient filters by client_id', async () => {
    const { repo, eq } = setup({ data: [], error: null })
    await expect(repo.getTrainersForClient()).resolves.toEqual([])
    expect(eq).toHaveBeenCalledWith('client_id', 'test-user')
  })

  it('handles pending invites with no client and missing embeds', async () => {
    const pending: TrainerClientRow = { ...row, client_id: null, status: 'pending', client: null, trainer: null }
    const { repo } = setup({ data: [pending], error: null })
    const [link] = await repo.getClientsForTrainer()
    expect(link).toMatchObject({ clientId: null, clientName: null, clientEmail: null, trainerName: null, status: 'pending' })
  })

  it('throws a descriptive error on failure', async () => {
    const { repo } = setup({ data: null, error: { message: 'boom' } })
    await expect(repo.getTrainersForClient()).rejects.toThrow('Failed to fetch trainers: boom')
  })
})

describe('SupabaseTrainerClientRepository — RPCs', () => {
  const rpcRepo = (result: { data: unknown; error: { message: string } | null }) => {
    const rpc = vi.fn().mockResolvedValue(result)
    return { repo: new SupabaseTrainerClientRepository({ rpc } as unknown as SupabaseClient), rpc }
  }

  it('inviteClient calls create_trainer_invite', async () => {
    const { repo, rpc } = rpcRepo({ data: { ...row, client_id: null, status: 'pending' }, error: null })
    const link = await repo.inviteClient('a@b.co')
    expect(rpc).toHaveBeenCalledWith('create_trainer_invite', { p_email: 'a@b.co' })
    expect(link.status).toBe('pending')
  })

  it('inviteClient surfaces the server message', async () => {
    const { repo } = rpcRepo({ data: null, error: { message: 'This athlete is already your client' } })
    await expect(repo.inviteClient('a@b.co')).rejects.toThrow('This athlete is already your client')
  })

  it('maps pending invites', async () => {
    const { repo, rpc } = rpcRepo({
      data: [{ id: 'i-1', trainer_id: 't-1', trainer_name: 'Coach', trainer_email: 'c@x.co', created_at: '2026-01-01' }],
      error: null,
    })
    const invites = await repo.getPendingInvitesForClient()
    expect(rpc).toHaveBeenCalledWith('get_my_pending_trainer_invites')
    expect(invites).toEqual([
      { id: 'i-1', trainerId: 't-1', trainerName: 'Coach', trainerEmail: 'c@x.co', createdAt: '2026-01-01' },
    ])
  })

  it('maps an invite lookup and returns null when not found', async () => {
    const found = rpcRepo({
      data: [{
        id: 'i-1', trainer_id: 't-1', trainer_name: 'Coach', trainer_email: 'c@x.co', status: 'pending',
        requires_email: true, email_matches: false, is_own_invite: false,
      }],
      error: null,
    })
    const lookup = await found.repo.getInviteByCode('ABC123')
    expect(found.rpc).toHaveBeenCalledWith('get_trainer_invite_by_code', { p_code: 'ABC123' })
    expect(lookup).toMatchObject({ requiresEmail: true, emailMatches: false, isOwnInvite: false, status: 'pending' })

    const missing = rpcRepo({ data: [], error: null })
    await expect(missing.repo.getInviteByCode('ABC123')).resolves.toBeNull()
  })

  it('acceptInvite passes either the code or the id', async () => {
    const { repo, rpc } = rpcRepo({ data: row, error: null })
    await repo.acceptInvite({ code: 'ABC123' })
    expect(rpc).toHaveBeenLastCalledWith('accept_trainer_invite', { p_code: 'ABC123' })
    await repo.acceptInvite({ inviteId: 'i-1' })
    expect(rpc).toHaveBeenLastCalledWith('accept_trainer_invite', { p_invite_id: 'i-1' })
  })

  it('declineInvite and archiveLink call their RPCs', async () => {
    const { repo, rpc } = rpcRepo({ data: { ...row, status: 'archived', ended_at: '2026-12-03T10:00:00Z' }, error: null })
    await repo.declineInvite('i-1')
    expect(rpc).toHaveBeenCalledWith('decline_trainer_invite', { p_invite_id: 'i-1' })
    const archived = await repo.archiveLink('tc-1')
    expect(rpc).toHaveBeenCalledWith('archive_trainer_link', { p_link_id: 'tc-1' })
    expect(archived.status).toBe('archived')
    expect(archived.endedAt).toBe('2026-12-03T10:00:00Z')
  })

  it('declineInvite throws on error', async () => {
    const { repo } = rpcRepo({ data: null, error: { message: 'Invite not found or no longer valid' } })
    await expect(repo.declineInvite('i-1')).rejects.toThrow('Invite not found or no longer valid')
  })
})

describe('SupabaseTrainerClientRepository — client stats', () => {
  it('maps get_trainer_client_stats rows', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        { client_id: 'c-1', last_workout_at: null, workouts_last_7_days: 2, plans_count: 1, volume_last_7_days: '1300.5' },
        { client_id: 'c-2', last_workout_at: null, workouts_last_7_days: 0, plans_count: 0 }, // a pre-P19.3 row
      ],
      error: null,
    })
    const repo = new SupabaseTrainerClientRepository({ rpc } as unknown as SupabaseClient)
    await expect(repo.getClientStats()).resolves.toEqual([
      { clientId: 'c-1', lastWorkoutAt: null, workoutsLast7Days: 2, volumeLast7Days: 1300.5, plansCount: 1 },
      { clientId: 'c-2', lastWorkoutAt: null, workoutsLast7Days: 0, volumeLast7Days: 0, plansCount: 0 },
    ])
    expect(rpc).toHaveBeenCalledWith('get_trainer_client_stats')
  })
})
