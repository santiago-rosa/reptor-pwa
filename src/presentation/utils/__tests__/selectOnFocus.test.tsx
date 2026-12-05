import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { selectOnFocus } from '../selectOnFocus'

const renderInput = () => {
  render(<input type="number" aria-label="weight" defaultValue={60} {...selectOnFocus} />)
  return screen.getByLabelText('weight') as HTMLInputElement
}

describe('selectOnFocus (P21.2)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('selects the whole value on focus, and again on the next frame', () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')
    let frame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => ((frame = cb), 1))
    const input = renderInput()

    input.focus()
    expect(select).toHaveBeenCalledTimes(1)
    frame?.(0)
    expect(select).toHaveBeenCalledTimes(2) // the browser may have cleared it on mouseup/touchend
  })

  it("doesn't reselect on the next frame if focus already moved away", () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select')
    let frame: FrameRequestCallback | undefined
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => ((frame = cb), 1))
    const input = renderInput()
    input.focus()
    input.blur()
    frame?.(0)
    expect(select).toHaveBeenCalledTimes(1)
  })

  it('cancels only the first mouseup after focus, so later clicks can place the caret', () => {
    const input = renderInput()
    input.focus()
    expect(fireEvent.mouseUp(input)).toBe(false) // default prevented
    expect(fireEvent.mouseUp(input)).toBe(true) // normal again
  })

  it('a blur without a mouseup (e.g. Tab) resets the guard', () => {
    const input = renderInput()
    input.focus()
    input.blur()
    expect(fireEvent.mouseUp(input)).toBe(true)
  })
})
