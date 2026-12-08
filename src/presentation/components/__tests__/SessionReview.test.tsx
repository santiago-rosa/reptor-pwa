import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ReviewBadge, SessionReviewPanel, TrainerFeedbackCard } from '../SessionReview'
import { SessionSummaryCard } from '../SessionSummaryCard'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const session: WorkoutSession = {
  id: 's-1',
  title: 'Leg Day',
  startedAt: '2026-11-20T10:00:00Z',
  finishedAt: '2026-11-20T11:00:00Z',
  exercises: [],
}

describe('session review UI (P20.2)', () => {
  it('badges a reviewed workout, or one with feedback only, and nothing else', () => {
    const { rerender } = render(<ReviewBadge session={{ reviewedAt: '2026-11-21T09:00:00Z' }} />)
    expect(screen.getByTestId('review-badge')).toHaveTextContent('Reviewed')
    rerender(<ReviewBadge session={{ trainerFeedback: 'Brace' }} />)
    expect(screen.getByTestId('review-badge')).toHaveTextContent('Coach feedback')
    rerender(<ReviewBadge session={{}} />)
    expect(screen.queryByTestId('review-badge')).not.toBeInTheDocument()
  })

  it('shows the Reviewed badge in the history list', () => {
    render(<SessionSummaryCard session={{ ...session, reviewedAt: '2026-11-21T09:00:00Z' }} />)
    expect(screen.getByTestId('review-badge')).toHaveTextContent('Reviewed')
  })

  it('attributes feedback to the coach, or to "your coach" when the name is hidden', () => {
    const { rerender } = render(<TrainerFeedbackCard session={{ ...session, trainerFeedback: 'Brace', reviewerName: 'Coach Alex' }} />)
    expect(screen.getByRole('region', { name: 'Coach feedback' })).toHaveTextContent('Feedback from Coach Alex')
    rerender(<TrainerFeedbackCard session={{ ...session, trainerFeedback: 'Brace' }} />)
    expect(screen.getByRole('region', { name: 'Coach feedback' })).toHaveTextContent('Feedback from your coach')
  })

  it('marks reviewed without feedback, and keeps the button off when nothing changed', async () => {
    const onReview = vi.fn().mockResolvedValue({ trainerFeedback: null, reviewedAt: 'now', reviewedBy: 't' })
    const { rerender } = render(<SessionReviewPanel session={session} clientName="Maria" onReview={onReview} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mark as reviewed' }))
    await waitFor(() => expect(onReview).toHaveBeenCalledWith({ feedback: '', reviewed: true }))
    expect(await screen.findByRole('status')).toHaveTextContent('Marked as reviewed.')

    rerender(<SessionReviewPanel session={{ ...session, reviewedAt: '2026-11-21T09:00:00Z' }} clientName="Maria" onReview={onReview} />)
    expect(screen.getByRole('button', { name: 'Mark as reviewed' })).toBeDisabled()
    expect(screen.getByText(/^Reviewed /)).toBeInTheDocument()
  })

  it('caps feedback at 2000 characters and waits for an unfinished workout', () => {
    const { rerender } = render(<SessionReviewPanel session={session} clientName="Maria" onReview={vi.fn()} />)
    expect(screen.getByLabelText('Feedback for Maria')).toHaveAttribute('maxLength', '2000')
    rerender(<SessionReviewPanel session={{ ...session, finishedAt: null }} clientName="Maria" onReview={vi.fn()} />)
    expect(screen.getByText(/isn't finished yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
