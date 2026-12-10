import { describe, it, expect, vi } from 'vitest'
import type { WorkoutSession } from '../../entities/WorkoutSession'
import type { IWorkoutSessionRepository } from '../../repositories/IWorkoutSessionRepository'
import { EditFinishedSession, toEditInput } from '../EditFinishedSession'

const session: WorkoutSession = {
  id: 's-1',
  title: '  Leg day  ',
  startedAt: '2026-12-01T10:00:00Z',
  finishedAt: '2026-12-01T11:00:00Z',
  feeling: 4,
  feelingNote: '  ',
  exercises: [
    {
      id: 'se-a', exerciseId: 'squat', exerciseName: 'Squat', orderIndex: 0, athleteNotes: ' Belt on ',
      sets: [
        { id: 'set-1', setNumber: 1, weightKg: 100, reps: 5, rpe: 8, isCompleted: true },
        { setNumber: 7, weightKg: 80, reps: 8, isCompleted: false, setType: 'drop' },
      ],
    },
  ],
}

describe('EditFinishedSession (P24.5)', () => {
  it('cleans the edit: trimmed title, notes, rating, renumbered sets, ids for new sets', () => {
    const input = toEditInput(session)
    expect(input).toMatchObject({ sessionId: 's-1', title: 'Leg day', feeling: 4, feelingNote: null })
    expect(input.exercises[0]!.athleteNotes).toBe('Belt on')
    const [first, added] = input.exercises[0]!.sets
    expect(first).toMatchObject({ id: 'set-1', setNumber: 1, rpe: 8, setType: 'normal' })
    expect(added).toMatchObject({ setNumber: 2, rpe: null, setType: 'drop' })
    expect(added!.id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('refuses what the database would refuse, with a readable message', () => {
    const withSet = (set: Partial<WorkoutSession['exercises'][number]['sets'][number]>): WorkoutSession => ({
      ...session,
      exercises: [{ ...session.exercises[0]!, sets: [{ setNumber: 1, weightKg: 1, reps: 1, isCompleted: true, ...set }] }],
    })
    expect(() => toEditInput({ ...session, title: '  ' })).toThrow('The workout needs a title')
    expect(() => toEditInput({ ...session, title: 'x'.repeat(201) })).toThrow(/at most 200/)
    expect(() => toEditInput({ ...session, finishedAt: null })).toThrow(/Only finished/)
    expect(() => toEditInput(withSet({ weightKg: -1 }))).toThrow('Squat, set 1: weight must be zero or more')
    expect(() => toEditInput(withSet({ reps: 2.5 }))).toThrow(/reps must be a whole number/)
    expect(() => toEditInput(withSet({ rpe: 11 }))).toThrow(/RPE must be between 1 and 10/)
    expect(() => toEditInput({ ...session, exercises: [{ ...session.exercises[0]!, sets: [] }] })).toThrow('Squat needs at least one set')
    expect(() => toEditInput({ ...session, exercises: [{ ...session.exercises[0]!, id: undefined }] })).toThrow(/hasn't been saved/)
  })

  it('saves through the repository and returns the re-read workout', async () => {
    const reread = { ...session, title: 'Leg day', editedAt: '2026-12-02T09:00:00Z' }
    const editFinished = vi.fn().mockResolvedValue(reread)
    const result = await new EditFinishedSession({ editFinished } as unknown as IWorkoutSessionRepository).execute(session)
    expect(editFinished).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 's-1', title: 'Leg day' }))
    expect(result).toBe(reread)
  })

  it('does not call the repository when the edit is invalid', async () => {
    const editFinished = vi.fn()
    await expect(new EditFinishedSession({ editFinished } as unknown as IWorkoutSessionRepository).execute({ ...session, title: '' })).rejects.toThrow()
    expect(editFinished).not.toHaveBeenCalled()
  })
})
