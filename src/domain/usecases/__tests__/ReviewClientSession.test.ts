import { describe, it, expect, vi } from 'vitest'
import { ReviewClientSession } from '../ReviewClientSession'
import { SESSION_FEEDBACK_MAX } from '../../entities/WorkoutSession'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'

const setup = () => {
  const review = vi.fn().mockResolvedValue({ trainerFeedback: 'x', reviewedAt: null, reviewedBy: 't' })
  const repo = { review } as unknown as IWorkoutSessionRepository
  return { review, usecase: new ReviewClientSession(repo) }
}

describe('ReviewClientSession (P20.2)', () => {
  it('trims the feedback and passes the review on', async () => {
    const { review, usecase } = setup()
    await usecase.execute({ sessionId: ' s-1 ', feedback: '  Great depth  ', reviewed: true })
    expect(review).toHaveBeenCalledWith({ sessionId: 's-1', feedback: 'Great depth', reviewed: true })
  })

  it('sends blank feedback as none', async () => {
    const { review, usecase } = setup()
    await usecase.execute({ sessionId: 's-1', feedback: '   ', reviewed: false })
    expect(review).toHaveBeenCalledWith({ sessionId: 's-1', feedback: null, reviewed: false })
  })

  it('refuses a missing workout id or feedback over the cap, before calling the server', async () => {
    const { review, usecase } = setup()
    await expect(usecase.execute({ sessionId: ' ', feedback: null, reviewed: true })).rejects.toThrow(/required/)
    await expect(usecase.execute({ sessionId: 's-1', feedback: 'x'.repeat(SESSION_FEEDBACK_MAX + 1), reviewed: true })).rejects.toThrow(/at most 2000/)
    expect(review).not.toHaveBeenCalled()
  })
})
