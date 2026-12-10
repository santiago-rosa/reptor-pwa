import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FeelingBadge, FeelingCard, FeelingPickerModal } from '../SessionFeeling'
import { SessionSummaryCard } from '../SessionSummaryCard'

describe('"How did you feel?" (P24.4)', () => {
  it('offers five faces; picking one and a note saves both, tapping it again clears it', () => {
    const onFinish = vi.fn()
    render(<FeelingPickerModal isOpen onFinish={onFinish} onBack={vi.fn()} />)
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Awful', 'Bad', 'Okay', 'Good', 'Great'])

    const save = screen.getByRole('button', { name: /^save$/i })
    expect(save).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: 'Great' }))
    expect(screen.getByRole('radio', { name: 'Great' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Great' }))
    expect(screen.getByRole('radio', { name: 'Great' })).toHaveAttribute('aria-checked', 'false')

    fireEvent.click(screen.getByRole('radio', { name: 'Okay' }))
    fireEvent.change(screen.getByLabelText(/note about how you felt/i), { target: { value: 'Short on time' } })
    fireEvent.click(save)
    expect(onFinish).toHaveBeenCalledWith(3, 'Short on time')
  })

  it('Skip finishes without a rating, and Back closes without finishing', () => {
    const onFinish = vi.fn()
    const onBack = vi.fn()
    render(<FeelingPickerModal isOpen onFinish={onFinish} onBack={onBack} initialFeeling={4} />)
    fireEvent.click(screen.getByRole('button', { name: /^skip$/i }))
    expect(onFinish).toHaveBeenCalledWith(null, '')
    fireEvent.click(screen.getByRole('button', { name: /^back$/i }))
    expect(onBack).toHaveBeenCalled()
  })

  it('caps the note at 500 characters and disables everything while saving', () => {
    render(<FeelingPickerModal isOpen isSaving onFinish={vi.fn()} onBack={vi.fn()} initialFeeling={4} />)
    expect(screen.getByLabelText(/note about how you felt/i)).toHaveAttribute('maxLength', '500')
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^skip$/i })).toBeDisabled()
  })

  it('renders nothing when closed', () => {
    render(<FeelingPickerModal isOpen={false} onFinish={vi.fn()} onBack={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('history cards show the face, and nothing when not rated', () => {
    const base = { id: 's', title: 'Legs', startedAt: '2026-11-20T10:00:00Z', finishedAt: '2026-11-20T11:00:00Z', exercises: [] }
    const { unmount } = render(<SessionSummaryCard session={{ ...base, feeling: 5 }} />)
    expect(screen.getByRole('img', { name: 'Felt great' })).toHaveTextContent('😄')
    unmount()
    render(<SessionSummaryCard session={base} />)
    expect(screen.queryByRole('img', { name: /^felt/i })).not.toBeInTheDocument()
  })

  it('the detail card shows a note even without a rating, and ignores invalid ratings', () => {
    const { unmount } = render(<FeelingCard session={{ feeling: null, feelingNote: 'Knee hurt' }} />)
    expect(screen.getByRole('region', { name: 'How it felt' })).toHaveTextContent('Knee hurt')
    unmount()
    const { container } = render(<><FeelingCard session={{ feeling: 7 as never }} /><FeelingBadge session={{ feeling: 0 as never }} /></>)
    expect(container).toBeEmptyDOMElement()
  })
})
