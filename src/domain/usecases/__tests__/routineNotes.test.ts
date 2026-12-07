import { describe, it, expect, vi } from 'vitest'
import { normalizeRoutineNotes, ROUTINE_NOTES_MAX, type Routine } from '../../entities/Routine'
import type { IRoutineRepository } from '../../repositories/IRoutineRepository'
import { CreateRoutine } from '../CreateRoutine'
import { UpdateRoutine } from '../UpdateRoutine'
import { StartSession } from '../StartSession'

const repo = () =>
  ({
    save: vi.fn().mockResolvedValue({ id: 'r', name: 'x', exercises: [] }),
    update: vi.fn().mockResolvedValue({ id: 'r', name: 'x', exercises: [] }),
  }) as unknown as IRoutineRepository & { save: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> }

describe('coaching notes (P20.1)', () => {
  it('trims notes and treats blank as none', () => {
    expect(normalizeRoutineNotes('  Pause at the bottom \n')).toBe('Pause at the bottom')
    expect(normalizeRoutineNotes('   ')).toBeNull()
    expect(normalizeRoutineNotes(undefined)).toBeNull()
    expect(normalizeRoutineNotes('x'.repeat(ROUTINE_NOTES_MAX))).toHaveLength(ROUTINE_NOTES_MAX)
  })

  it('refuses notes longer than the database allows, before saving', async () => {
    const r = repo()
    const tooLong = 'x'.repeat(ROUTINE_NOTES_MAX + 1)
    await expect(new CreateRoutine(r).execute({ name: 'A', notes: tooLong, exercises: [] })).rejects.toThrow(/at most 2000/)
    await expect(
      new CreateRoutine(r).execute({ name: 'A', exercises: [{ exerciseId: 'e', orderIndex: 0, sets: 3, repsMin: 8, notes: tooLong }] })
    ).rejects.toThrow(/at most 2000/)
    expect(r.save).not.toHaveBeenCalled()
  })

  it('cleans routine and exercise notes on create', async () => {
    const r = repo()
    await new CreateRoutine(r).execute({
      name: 'A',
      notes: ' Warm up ',
      exercises: [{ exerciseId: 'e', orderIndex: 0, sets: 3, repsMin: 8, notes: ' ' }],
    })
    expect(r.save).toHaveBeenCalledWith(expect.objectContaining({ notes: 'Warm up', exercises: [expect.objectContaining({ notes: null })] }))
  })

  it('leaves stored notes alone on an update that does not send them, and clears them with a blank', async () => {
    const r = repo()
    await new UpdateRoutine(r).execute({ id: 'r', name: 'Renamed' })
    expect(r.update.mock.calls[0]![0]).not.toHaveProperty('notes')
    expect(r.update.mock.calls[0]![0]).not.toHaveProperty('exercises')

    await new UpdateRoutine(r).execute({ id: 'r', notes: '  ' })
    expect(r.update.mock.calls[1]![0]).toMatchObject({ notes: null })
  })

  it('copies the routine notes and cues into a new workout', () => {
    const routine: Routine = {
      id: 'r-1',
      name: 'Heavy',
      notes: 'Rest 2 min',
      exercises: [
        { exerciseId: 'e-1', orderIndex: 0, sets: 2, repsMin: 5, notes: 'Brace' },
        { exerciseId: 'e-2', orderIndex: 1, sets: 2, repsMin: 8 },
      ],
    }
    const session = new StartSession().execute({ routine })
    expect(session.routineNotes).toBe('Rest 2 min')
    expect(session.exercises.map((e) => e.routineNotes)).toEqual(['Brace', null])
    expect(new StartSession().execute({ title: 'Quick' }).routineNotes).toBeNull()
  })
})
