import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseOrganizationRepository } from '../SupabaseOrganizationRepository'

const withRpc = (result: { data: unknown; error: { message: string } | null }) => {
  const rpc = vi.fn().mockResolvedValue(result)
  return { rpc, repo: new SupabaseOrganizationRepository({ rpc } as unknown as SupabaseClient) }
}

describe('SupabaseOrganizationRepository, the gym dashboard (P36.7a)', () => {
  it('maps the members\' activity', async () => {
    const { rpc, repo } = withRpc({
      data: [{ user_id: 'u1', joined_at: '2026-12-01T10:00:00Z', last_workout_at: null, workouts_7d: null, workouts_30d: 2 }],
      error: null,
    })
    await expect(repo.getMemberActivity('o1')).resolves.toEqual([
      { userId: 'u1', joinedAt: '2026-12-01T10:00:00Z', lastWorkoutAt: null, workouts7d: 0, workouts30d: 2 },
    ])
    expect(rpc).toHaveBeenCalledWith('get_organization_member_activity', { p_org: 'o1' })
  })

  it('maps the action log, passing the limit', async () => {
    const { rpc, repo } = withRpc({
      data: [{ id: 7, action: 'rename', detail: 'Iron 2', created_at: '2026-12-18T10:00:00Z', actor_id: 'u0', actor_name: 'Olga', target_id: null, target_name: null }],
      error: null,
    })
    await expect(repo.listActions('o1', 50)).resolves.toEqual([
      { id: 7, action: 'rename', detail: 'Iron 2', createdAt: '2026-12-18T10:00:00Z', actorName: 'Olga', targetName: null },
    ])
    expect(rpc).toHaveBeenCalledWith('list_organization_actions', { p_org: 'o1', p_limit: 50 })
  })

  it('renames the gym', async () => {
    const { rpc, repo } = withRpc({ data: { id: 'o1', name: 'Iron 2', logo_path: null }, error: null })
    await expect(repo.rename('o1', 'Iron 2')).resolves.toEqual({ id: 'o1', name: 'Iron 2', logoPath: null })
    expect(rpc).toHaveBeenCalledWith('rename_organization', { p_org: 'o1', p_name: 'Iron 2' })
  })

  it('surfaces the server\'s refusal', async () => {
    const { repo } = withRpc({ data: null, error: { message: 'Only the gym owner can do this' } })
    await expect(repo.rename('o1', 'X')).rejects.toThrow('Only the gym owner can do this')
    await expect(repo.listActions('o1')).rejects.toThrow('Only the gym owner can do this')
  })
})
