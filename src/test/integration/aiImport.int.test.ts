import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail } from './harness'
import { ParseWorkoutImportJson } from '@/domain/usecases/ParseWorkoutImportJson'
import type { CreateRoutineInput } from '@/domain/repositories/IRoutineRepository'

describe('AI JSON import for a client (P18.3)', () => {
  it("saves parsed routines into the client's account, coach-authored and read-only to the client", async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    const link = await linkByEmail(coach, client)

    const catalog = await coach.uc.getAllExercises.execute()
    const [first, second] = catalog
    const json = JSON.stringify({
      routines: [
        { name: 'Imported A', exercises: [{ exerciseName: first!.name, sets: 4, repsMin: 6, repsMax: 8 }] },
        { name: 'Imported B', exercises: [{ exerciseId: second!.id, sets: 3, repsMin: 12 }] },
      ],
    })
    const parsed = new ParseWorkoutImportJson().execute('```json\n' + json + '\n```', catalog)
    expect(parsed.errors).toEqual([])
    expect(parsed.routines).toHaveLength(2)

    // Same mapping and save path as the client detail page (ImportRoutineModal → clientDetailStore.createRoutine)
    for (const routine of parsed.routines) {
      const input: CreateRoutineInput = {
        name: routine.name,
        exercises: routine.exercises.map((ex, orderIndex) => ({
          exerciseId: ex.exerciseId,
          orderIndex,
          sets: ex.sets,
          repsMin: ex.repsMin,
          repsMax: ex.repsMax,
        })),
      }
      await coach.uc.createRoutine.execute({ ...input, userId: client.id })
    }

    const routines = await client.uc.getAllRoutines.execute()
    expect(routines.map((r) => r.name).sort()).toEqual(['Imported A', 'Imported B'])
    expect(routines.every((r) => r.userId === client.id && r.createdBy === coach.id)).toBe(true)
    expect(routines.find((r) => r.name === 'Imported A')?.exercises).toMatchObject([
      { exerciseId: first!.id, sets: 4, repsMin: 6, repsMax: 8 },
    ])

    const imported = routines[0]!
    await attempt(() => client.uc.updateRoutine.execute({ id: imported.id, name: 'Mine now' }))
    expect((await client.repos.routines.findById(imported.id))?.name).toBe(imported.name)

    // After an unlink the coach can no longer import into the client's account
    await coach.uc.archiveLink.execute(link.id)
    expect(await attempt(() => coach.uc.createRoutine.execute({ name: 'Late', userId: client.id, exercises: [] }))).not.toBeNull()
  })
})
