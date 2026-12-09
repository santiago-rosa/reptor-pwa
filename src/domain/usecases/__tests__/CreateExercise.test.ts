import { describe, it, expect, vi } from 'vitest'
import { CreateExercise } from '../CreateExercise'
import type { IExerciseRepository } from '../../repositories/IExerciseRepository'

const repoReturningInput = (): IExerciseRepository => ({
  findAll: vi.fn(),
  create: vi.fn().mockImplementation(async (input) => ({ id: 'new', ...input, createdBy: 'me', archivedAt: null })),
})

describe('CreateExercise (P23.2)', () => {
  it('tidies the name and stores the muscle group slug with its bilingual label', async () => {
    const repo = repoReturningInput()
    await new CreateExercise(repo).execute({ name: '  Landmine   press ', muscleGroup: 'core', equipment: 'barbell' })

    expect(repo.create).toHaveBeenCalledWith({
      name: 'Landmine press',
      muscleGroups: ['core', 'Abdomen y Core / Abs & Core'],
      equipment: 'barbell',
      category: 'strength',
    })
  })

  it('files full body & cardio exercises as cardio', async () => {
    const repo = repoReturningInput()
    await new CreateExercise(repo).execute({ name: 'Sled push', muscleGroup: 'full_body', equipment: 'other' })
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ category: 'cardio' }))
  })

  it.each([
    [{ name: '   ', muscleGroup: 'chest', equipment: 'barbell' }, 'Give the exercise a name'],
    [{ name: 'x'.repeat(101), muscleGroup: 'chest', equipment: 'barbell' }, 'Keep the name under 100 characters'],
    [{ name: 'Press', muscleGroup: '', equipment: 'barbell' }, 'Choose a muscle group'],
    [{ name: 'Press', muscleGroup: 'wings', equipment: 'barbell' }, 'Choose a muscle group'],
    [{ name: 'Press', muscleGroup: 'chest', equipment: 'trebuchet' }, 'Choose the equipment'],
  ])('rejects %o', async (input, message) => {
    const repo = repoReturningInput()
    await expect(new CreateExercise(repo).execute(input)).rejects.toThrow(message)
    expect(repo.create).not.toHaveBeenCalled()
  })
})
