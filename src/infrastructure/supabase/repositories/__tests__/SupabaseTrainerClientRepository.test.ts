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
