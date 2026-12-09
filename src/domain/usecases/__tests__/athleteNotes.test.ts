import { describe, it, expect, vi } from 'vitest'
import { ATHLETE_NOTES_MAX, normalizeAthleteNotes, type WorkoutSession } from '../../entities/WorkoutSession'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'
import { FinishSession } from '../FinishSession'

describe('athlete notes (P24.3)', () => {
  it('trims, treats blank as none and caps the length without throwing', () => {
    expect(normalizeAthleteNotes('  Seat on 4 \n')).toBe('Seat on 4')
    expect(normalizeAthleteNotes('   ')).toBeNull()
    expect(normalizeAthleteNotes(undefined)).toBeNull()
    expect(normalizeAthleteNotes('x'.repeat(ATHLETE_NOTES_MAX + 50))).toHaveLength(ATHLETE_NOTES_MAX)
  })

  it('finishing a workout cleans each exercise note', async () => {
    const save = vi.fn(async (s: WorkoutSession) => s)
    const saved = await new FinishSession({ save } as unknown as IWorkoutSessionRepository).execute({
      id: 's',
      title: 'W',
      startedAt: new Date(),
      exercises: [
        { exerciseId: 'a', orderIndex: 0, sets: [], athleteNotes: ' Grip felt weak ' },
        { exerciseId: 'b', orderIndex: 1, sets: [], athleteNotes: '  ' },
        { exerciseId: 'c', orderIndex: 2, sets: [] },
      ],
    })
    expect(saved.exercises.map((e) => e.athleteNotes)).toEqual(['Grip felt weak', null, null])
  })
})
