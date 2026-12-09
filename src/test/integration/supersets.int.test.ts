import { describe, it, expect } from 'vitest'
import { createUser, exerciseIds, linkByEmail } from './harness'
import { ParseWorkoutImportJson } from '@/domain/usecases/ParseWorkoutImportJson'
import { moveWithSupersets } from '@/domain/entities/Superset'

const groupsOf = (exercises: { supersetGroup?: number | null }[]) => exercises.map((e) => e.supersetGroup ?? null)

describe('supersets (P24.2a/b)', () => {
  it('a routine keeps its supersets through save, edit, a workout and history', async () => {
    const athlete = await createUser('Athlete')
    const [bench, row, curl, press] = await exerciseIds(athlete, 4)
    const ex = (exerciseId: string, orderIndex: number, supersetGroup: number | null) => ({ exerciseId, orderIndex, sets: 2, repsMin: 8, supersetGroup })

    // The use case normalizes whatever numbers it's given
    const routine = await athlete.uc.createRoutine.execute({ name: 'Upper', exercises: [ex(bench!, 0, 5), ex(row!, 1, 5), ex(curl!, 2, null)] })
    expect(groupsOf(routine.exercises)).toEqual([1, 1, null])

    // Edit: append press to the superset and re-read
    const edited = await athlete.uc.updateRoutine.execute({
      id: routine.id,
      exercises: [ex(curl!, 0, null), ex(bench!, 1, 1), ex(row!, 2, 1), ex(press!, 3, 1)],
    })
    expect(groupsOf(edited.exercises)).toEqual([null, 1, 1, 1])

    const session = athlete.uc.startSession.execute({ routine: edited, userId: athlete.id })
    expect(groupsOf(session.exercises)).toEqual([null, 1, 1, 1])
    for (const e of session.exercises) for (const s of e.sets) Object.assign(s, { weightKg: 40, reps: 8, isCompleted: true })
    const saved = await athlete.uc.finishSession.execute(session)
    expect(groupsOf(saved.exercises)).toEqual([null, 1, 1, 1])

    const [fromHistory] = await athlete.uc.getWorkoutHistory.execute()
    expect(fromHistory!.exercises.map((e) => [e.exerciseId, e.supersetGroup])).toEqual([[curl, null], [bench, 1], [row, 1], [press, 1]])

    // Re-syncing the same workout (offline retry) keeps the grouping
    await athlete.uc.finishSession.execute(saved)
    expect(groupsOf((await athlete.uc.getWorkoutSession.execute(saved.id))!.exercises)).toEqual([null, 1, 1, 1])
  })

  it('cloning a template to a client carries its supersets; the coach sees them in the client workout', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const [a, b, c] = await exerciseIds(coach, 3)

    const template = await coach.uc.createRoutine.execute({
      name: 'Giant Set Day',
      isTemplate: true,
      exercises: [a!, b!, c!].map((exerciseId, orderIndex) => ({ exerciseId, orderIndex, sets: 3, repsMin: 10, supersetGroup: 1 })),
    })
    expect(groupsOf(template.exercises)).toEqual([1, 1, 1])

    const results = await coach.uc.cloneRoutineToClients.execute(template.id, [client.id])
    expect(results.map((r) => r.ok)).toEqual([true])
    const [copy] = await client.uc.getAllRoutines.execute()
    expect(groupsOf(copy!.exercises)).toEqual([1, 1, 1])

    const session = client.uc.startSession.execute({ routine: copy!, userId: client.id })
    const saved = await client.uc.finishSession.execute(session)
    const coachView = await coach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect(groupsOf(coachView!.exercises)).toEqual([1, 1, 1])
  })

  it('AI import groups "superset" labels into a saved routine (P24.2b)', async () => {
    const athlete = await createUser('Athlete')
    const catalog = (await athlete.uc.getAllExercises.execute()).filter((e) => !e.createdBy)
    const [a, b, c] = catalog
    const parsed = new ParseWorkoutImportJson().execute(
      JSON.stringify({
        name: 'Imported Upper',
        exercises: [
          { exerciseId: a!.id, sets: 3, repsMin: 8, superset: 'A' },
          { exerciseId: b!.id, sets: 3, repsMin: 8, superset: 'A' },
          { exerciseId: c!.id, sets: 3, repsMin: 12 },
        ],
      }),
      catalog
    )
    expect(parsed.errors).toEqual([])
    // Same mapping as ImportRoutineModal
    const routine = await athlete.uc.createRoutine.execute({
      name: parsed.routines[0]!.name,
      exercises: parsed.routines[0]!.exercises.map((ex, orderIndex) => ({
        exerciseId: ex.exerciseId, orderIndex, sets: ex.sets, repsMin: ex.repsMin, repsMax: ex.repsMax, supersetGroup: ex.supersetGroup,
      })),
    })
    expect(groupsOf((await athlete.uc.getAllRoutines.execute()).find((r) => r.id === routine.id)!.exercises)).toEqual([1, 1, null])
  })

  it('a reordered workout saves its new order and supersets (P24.2c)', async () => {
    const athlete = await createUser('Athlete')
    const [a, b, c] = await exerciseIds(athlete, 3)
    const routine = await athlete.uc.createRoutine.execute({
      name: 'Upper',
      exercises: [a!, b!, c!].map((exerciseId, orderIndex) => ({ exerciseId, orderIndex, sets: 1, repsMin: 8, supersetGroup: orderIndex < 2 ? 1 : null })),
    })
    const session = athlete.uc.startSession.execute({ routine, userId: athlete.id })
    // What the workout store does on a move: c drops between a and b and joins their superset
    session.exercises = moveWithSupersets(session.exercises, 2, 1).map((e, orderIndex) => ({ ...e, orderIndex }))
    const saved = await athlete.uc.finishSession.execute(session)

    const fromServer = await athlete.uc.getWorkoutSession.execute(saved.id)
    expect(fromServer!.exercises.map((e) => [e.exerciseId, e.supersetGroup])).toEqual([[a, 1], [c, 1], [b, 1]])
  })
})
