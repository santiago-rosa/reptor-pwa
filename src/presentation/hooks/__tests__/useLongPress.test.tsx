import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { useLongPress, LONG_PRESS_MS } from '../useLongPress'

function Card({ onLongPress }: { onLongPress: () => void }) {
  const handlers = useLongPress(onLongPress)
  return (
    <div data-testid="card" {...handlers}>
      <span>Bench Press</span>
      <input aria-label="weight" />
      <button type="button">Add set</button>
    </div>
  )
}

describe('useLongPress (P24.2c)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fires after holding still on the card', () => {
    const onLongPress = vi.fn()
    render(<Card onLongPress={onLongPress} />)
    fireEvent.pointerDown(screen.getByText('Bench Press'), { button: 0, clientX: 10, clientY: 10 })
    vi.advanceTimersByTime(LONG_PRESS_MS - 1)
    expect(onLongPress).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onLongPress).toHaveBeenCalledTimes(1)
  })

  it('a tap, a scroll (moving the finger) or a press on a control does not fire', () => {
    const onLongPress = vi.fn()
    render(<Card onLongPress={onLongPress} />)
    const card = screen.getByTestId('card')

    fireEvent.pointerDown(card, { button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerUp(card)
    vi.advanceTimersByTime(LONG_PRESS_MS)

    fireEvent.pointerDown(card, { button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(card, { clientX: 10, clientY: 40 })
    vi.advanceTimersByTime(LONG_PRESS_MS)

    fireEvent.pointerDown(screen.getByLabelText('weight'), { button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Add set' }), { button: 0, clientX: 10, clientY: 10 })
    vi.advanceTimersByTime(LONG_PRESS_MS)

    expect(onLongPress).not.toHaveBeenCalled()
  })
})
