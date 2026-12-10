import { describe, it, expect, vi } from 'vitest'
import { FEELING_NOTE_MAX, normalizeFeeling, normalizeFeelingNote, type WorkoutSession } from '../../entities/WorkoutSession'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'
import { FinishSession } from '../FinishSession'

describe('"How did you feel?" (P24.4)', () => {
  it('keeps only whole ratings 1-5 and never throws', () => {
    expect([1, 2, 3, 4, 5].map(normalizeFeeling)).toEqual([1, 2, 3, 4, 5])
    expect([0, 6, 2.5, -1, NaN, '3', null, undefined].map(normalizeFeeling)).toEqual(Array(8).fill(null))
  })

  it('trims the note, treats blank as none and caps it without throwing', () => {
    expect(normalizeFeelingNote('  Slept badly \n')).toBe('Slept badly')
    expect(normalizeFeelingNote('   ')).toBeNull()
    expect(normalizeFeelingNote(undefined)).toBeNull()
    expect(normalizeFeelingNote('x'.repeat(FEELING_NOTE_MAX + 20))).toHaveLength(FEELING_NOTE_MAX)
  })

  it('finishing a workout cleans the rating and note', async () => {
    const save = vi.fn(async (s: WorkoutSession) => s)
    const finish = new FinishSession({ save } as unknown as IWorkoutSessionRepository)
    const base = { id: 's', title: 'W', startedAt: new Date(), exercises: [] }

    const rated = await finish.execute({ ...base, feeling: 4, feelingNote: ' Slept badly ' })
    expect([rated.feeling, rated.feelingNote]).toEqual([4, 'Slept badly'])

    const skipped = await finish.execute(base)
    expect([skipped.feeling, skipped.feelingNote]).toEqual([null, null])

    const bad = await finish.execute({ ...base, feeling: 9 as never, feelingNote: '  ' })
    expect([bad.feeling, bad.feelingNote]).toEqual([null, null])
  })
})
