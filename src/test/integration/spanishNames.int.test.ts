import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail } from './harness'

/**
 * P25.1: the routine and workout queries bring each catalog exercise's Spanish name, for the
 * coach and the client alike; a custom exercise has none and shows its own name everywhere.
 */
describe('Spanish exercise names (P25.1)', () => {
  it('routines and workouts carry the catalog Spanish name; custom exercises carry none', async () => {
    const coach = await createUser('EsCoach', { trainer: true })
    const client = await createUser('EsClient')
    await linkByEmail(coach, client)

    const catalog = (await client.uc.getAllExercises.execute()).filter((e) => !e.createdBy && e.nameEs)
    const bench = catalog[0]!
    const custom = await coach.uc.createExercise.execute({ name: 'Landmine Rotation', muscleGroup: 'core', equipment: 'barbell' })

    const routine = await coach.uc.createRoutine.execute({
      name: 'Bilingual',
      userId: client.id,
      exercises: [
        { exerciseId: bench.id, orderIndex: 0, sets: 1, repsMin: 5 },
        { exerciseId: custom.id, orderIndex: 1, sets: 1, repsMin: 10 },
      ],
    })
    const seen = (await client.uc.getAllRoutines.execute()).find((r) => r.id === routine.id)!
    expect(seen.exercises[0]).toMatchObject({ exerciseName: bench.name, exerciseNameEs: bench.nameEs })
    expect(seen.exercises[1]).toMatchObject({ exerciseName: 'Landmine Rotation' })
    expect(seen.exercises[1]).not.toHaveProperty('exerciseNameEs')

    // Starting the routine copies the names; the saved workout reads them back, for the coach too
    const session = client.uc.startSession.execute({ routine: seen, userId: client.id })
    expect(session.exercises[0]?.exerciseNameEs).toBe(bench.nameEs)
    const done = session.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, isCompleted: true, weightKg: 20 })) }))
    const saved = await client.uc.finishSession.execute({ ...session, exercises: done, finishedAt: new Date() })

    const asCoach = await coach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect(asCoach?.exercises.map((e) => e.exerciseNameEs ?? null)).toEqual([bench.nameEs, null])
  })

  it('every catalog exercise has a Spanish name, the legacy rows included (P38.2)', async () => {
    const athlete = await createUser('EsCatalog')
    const catalog = (await athlete.uc.getAllExercises.execute()).filter((e) => !e.createdBy)
    expect(catalog.length).toBeGreaterThanOrEqual(826)
    expect(catalog.filter((e) => !e.nameEs?.trim()).map((e) => e.name)).toEqual([])

    // The 7 legacy rows from the original seed, which old workouts reference
    const byName = new Map(catalog.map((e) => [e.name, e]))
    expect(byName.get('Pull-Up')).toMatchObject({ nameEn: 'Pull-Up', nameEs: 'Dominadas' })
    expect(byName.get('Lat Pulldown')?.nameEs).toBe('Jalón al pecho')
    expect(byName.get('Seated Cable Row')?.nameEs).toBe('Remo sentado en polea baja')
  })
})
