import type { FocusEvent, MouseEvent } from 'react'

const JUST_FOCUSED = 'selectOnFocus'

/**
 * Spread onto numeric inputs (`<input {...selectOnFocus} />`): focusing by tap, click or Tab
 * selects the whole value, so typing replaces it instead of editing digits (P21.2).
 *
 * Browsers place the caret on the mouseup/touchend that follows a tap (desktop Chrome/Safari,
 * iOS), which would undo the selection. So: select on focus and again on the next frame, and
 * cancel only the first mouseup after focus. Later clicks still place the caret normally.
 */
export const selectOnFocus = {
  onFocus: (e: FocusEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    input.dataset[JUST_FOCUSED] = '1'
    input.select()
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.select()
    })
  },
  onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    if (input.dataset[JUST_FOCUSED]) {
      delete input.dataset[JUST_FOCUSED]
      e.preventDefault()
    }
  },
  onBlur: (e: FocusEvent<HTMLInputElement>) => {
    delete e.currentTarget.dataset[JUST_FOCUSED]
  },
}
