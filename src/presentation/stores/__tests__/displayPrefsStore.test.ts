import { describe, it, expect, beforeEach } from 'vitest'
import { useDisplayPrefsStore, DISPLAY_PREFS_KEY } from '../displayPrefsStore'
import { textScaleStyle, TEXT_SIZES } from '../../utils/textSize'

describe('displayPrefsStore (P21.7)', () => {
  beforeEach(() => {
    localStorage.clear()
    useDisplayPrefsStore.setState({ workoutTextSize: 'normal' })
  })

  it('defaults to Normal', () => {
    expect(useDisplayPrefsStore.getState().workoutTextSize).toBe('normal')
  })

  it('saves the choice on this device', () => {
    useDisplayPrefsStore.getState().setWorkoutTextSize('large')
    const stored = JSON.parse(localStorage.getItem(DISPLAY_PREFS_KEY) ?? '{}') as { state?: unknown }
    expect(stored.state).toEqual({ workoutTextSize: 'large' })
  })

  it('restores a saved choice after a reload', async () => {
    localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify({ state: { workoutTextSize: 'xlarge' }, version: 1 }))
    await useDisplayPrefsStore.persist.rehydrate()
    expect(useDisplayPrefsStore.getState().workoutTextSize).toBe('xlarge')
  })

  it('falls back to Normal for an unknown stored value', async () => {
    localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify({ state: { workoutTextSize: 'huge' }, version: 1 }))
    await useDisplayPrefsStore.persist.rehydrate()
    expect(useDisplayPrefsStore.getState().workoutTextSize).toBe('normal')
  })
})

describe('textScaleStyle', () => {
  it('maps each size to its --ts multiplier', () => {
    expect(TEXT_SIZES.map((s) => textScaleStyle(s.id))).toEqual([{ '--ts': '1' }, { '--ts': '1.15' }, { '--ts': '1.3' }])
  })
})
