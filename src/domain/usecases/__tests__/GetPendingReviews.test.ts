import { describe, it, expect, vi } from 'vitest'
import { GetPendingReviews } from '../GetPendingReviews'
import { PENDING_REVIEW_DAYS } from '../../entities/PendingReview'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'
import type { TrainerClient } from '../../entities/TrainerClient'

const link = (clientId: string | null, status: TrainerClient['status']): TrainerClient => ({
  id: `tc-${clientId}-${status}`,
  trainerId: 't',
  trainerName: null,
  trainerEmail: null,
  clientId,
  clientName: null,
  clientEmail: null,
  inviteEmail: null,
  inviteCode: 'CODE',
  status,
})

const setup = (rows: unknown[] = []) => {
  const findAwaitingReview = vi.fn().mockResolvedValue(rows)
  const usecase = new GetPendingReviews({ findAwaitingReview } as unknown as IWorkoutSessionRepository)
  return { findAwaitingReview, usecase }
}

describe('GetPendingReviews (P30.2)', () => {
  it('asks only about active clients, once each, over the last 14 days', async () => {
    const { findAwaitingReview, usecase } = setup()
    const now = new Date('2026-12-11T12:00:00Z')
    await usecase.execute([link('a', 'active'), link('a', 'active'), link('b', 'archived'), link(null, 'pending'), link('c', 'active')], now)
    expect(findAwaitingReview).toHaveBeenCalledWith(['a', 'c'], new Date(now.getTime() - PENDING_REVIEW_DAYS * 86_400_000))
  })

  it("doesn't query without active clients", async () => {
    const { findAwaitingReview, usecase } = setup()
    expect(await usecase.execute([link('b', 'archived')])).toEqual([])
    expect(findAwaitingReview).not.toHaveBeenCalled()
  })

  it('returns the newest workout first', async () => {
    const { usecase } = setup([
      { sessionId: 'old', clientId: 'a', title: null, startedAt: '2026-12-01T10:00:00Z' },
      { sessionId: 'new', clientId: 'a', title: null, startedAt: new Date('2026-12-10T10:00:00Z') },
    ])
    expect((await usecase.execute([link('a', 'active')])).map((p) => p.sessionId)).toEqual(['new', 'old'])
  })
})
