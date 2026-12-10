import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, logWorkout } from './harness'
import { ParseWorkoutImportJson } from '@/domain/usecases/ParseWorkoutImportJson'
import {
  CompleteRoutineImport,
  importReviewItems,
  initialDecisions,
} from '@/domain/usecases/CompleteRoutineImport'
import { pickableExercises } from '@/presentation/utils/pickableExercises'

/**
 * P27.2: an AI import that names exercises the list doesn't have. Same path as ImportRoutineModal
 * on a client's page: parse with the coach's pickable list for that client, create the missing
 * exercises as the coach's own (CreateExercise), then save the routine into the client's account.
 */
describe('importing a plan with exercises the list lacks (P27.2)', () => {
  it("creates them as the coach's custom exercises; the client logs them, a stranger can't read them, a re-import reuses them", async () => {
    const coach = await createUser('ImpCoach', { trainer: true })
    const client = await createUser('ImpClient')
    const stranger = await createUser('ImpStranger')
    await linkByEmail(coach, client)

    const catalogBefore = (await coach.uc.getAllExercises.execute()).filter((e) => !e.createdBy).length
    const [listed] = await coach.uc.getAllExercises.execute()
    const plan = JSON.stringify({
      routines: [
        {
          name: 'Piernas [Miércoles]',
          exercises: [
            { exerciseName: listed!.name, sets: 3, repsMin: 12, superset: '1' },
            {
              exerciseName: 'Patada a una pierna en máquina ranita',
              sets: 3,
              repsMin: 10,
              superset: '1',
              custom: { muscleGroup: 'glutes', equipment: 'machine' },
              notes: '50–80 kg. 10 por lado.',
            },
          ],
        },
      ],
    })

    const importFor = async () => {
      const pickable = pickableExercises(await coach.uc.getAllExercises.execute(), coach.id, { kind: 'client', clientId: client.id })
      const parsed = new ParseWorkoutImportJson().execute(plan, pickable)
      expect(parsed.errors).toEqual([])
      const items = importReviewItems(parsed.routines)
      const inputs = await new CompleteRoutineImport((input) => coach.uc.createExercise.execute(input)).execute(
        parsed.routines,
        initialDecisions(items, true),
        pickable,
      )
      const routine = await coach.uc.createRoutine.execute({ ...inputs[0]!, userId: client.id })
      return { items, routine }
    }

    const first = await importFor()
    expect(first.items.map((i) => i.requestedName)).toEqual(['Patada a una pierna en máquina ranita'])

    const created = (await coach.uc.getAllExercises.execute()).find((e) => e.name === 'Patada a una pierna en máquina ranita')
    expect(created).toMatchObject({ createdBy: coach.id, equipment: 'machine', muscleGroups: ['glutes', 'Glúteos / Glutes'] })

    // The client sees the routine with the coach's exercise and its cue, and logs it
    const seen = (await client.uc.getAllRoutines.execute()).find((r) => r.id === first.routine.id)!
    expect(seen.exercises.map((e) => [e.exerciseId, e.supersetGroup])).toEqual([
      [listed!.id, 1],
      [created!.id, 1],
    ])
    expect(seen.exercises[1]).toMatchObject({ exerciseName: 'Patada a una pierna en máquina ranita', notes: '50–80 kg. 10 por lado.' })
    const workout = await logWorkout(client, seen, { weightKg: 60, reps: 10 })
    expect((await client.uc.getWorkoutSession.execute(workout.id))?.exercises[1]?.exerciseName).toBe('Patada a una pierna en máquina ranita')

    // A stranger can't read it, and the catalog is unchanged
    expect((await stranger.uc.getAllExercises.execute()).some((e) => e.id === created!.id)).toBe(false)
    expect((await coach.uc.getAllExercises.execute()).filter((e) => !e.createdBy)).toHaveLength(catalogBefore)

    // Importing the same plan again matches the coach's exercise exactly: nothing to review, no duplicate
    const second = await importFor()
    expect(second.items).toEqual([])
    expect(second.routine.exercises[1]?.exerciseId).toBe(created!.id)
    expect((await coach.uc.getAllExercises.execute()).filter((e) => e.createdBy === coach.id)).toHaveLength(1)
  })
})
