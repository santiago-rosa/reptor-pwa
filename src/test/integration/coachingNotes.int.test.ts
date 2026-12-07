import { describe, it, expect } from 'vitest'
import { createUser, exerciseIds, linkByEmail } from './harness'

/** P20.1: coaching notes round-trip through the real schema, RLS and clone RPCs. */
describe('coaching notes (P20.1)', () => {
  it('a coach writes cues on a client routine; the client trains with them', async () => {
    const coach = await createUser('NotesCoach', { trainer: true })
    const client = await createUser('NotesClient')
    await linkByEmail(coach, client)
    const [ex1, ex2] = await exerciseIds(coach, 2)

    const routine = await coach.uc.createRoutine.execute({
      name: 'Heavy Day',
      userId: client.id,
      notes: '  Warm up 10 min  ',
      exercises: [
        { exerciseId: ex1!, orderIndex: 0, sets: 3, repsMin: 5, notes: 'Pause 2 s at the bottom' },
        { exerciseId: ex2!, orderIndex: 1, sets: 3, repsMin: 8, notes: '   ' },
      ],
    })
    // Trimmed, and a blank cue is stored as no cue
    expect(routine.notes).toBe('Warm up 10 min')
    expect(routine.exercises.map((e) => e.notes)).toEqual(['Pause 2 s at the bottom', null])

    const [seen] = await client.uc.getAllRoutines.execute()
    expect(seen).toMatchObject({ id: routine.id, notes: 'Warm up 10 min' })

    // Starting the workout carries the cues into the session (device only)
    const session = client.uc.startSession.execute({ routine: seen!, userId: client.id })
    expect(session.routineNotes).toBe('Warm up 10 min')
    expect(session.exercises.map((e) => e.routineNotes)).toEqual(['Pause 2 s at the bottom', null])
    // ...and saving the session ignores them
    await expect(client.uc.finishSession.execute(session)).resolves.toMatchObject({ id: session.id })

    // The client can't rewrite the coach's notes
    const blocked = await client.client.from('routines').update({ notes: 'mine' }).eq('id', routine.id).select('id')
    expect(blocked.data).toEqual([])
  })

  it('editing keeps notes unless they are sent, and a blank note clears them', async () => {
    const athlete = await createUser('NotesAthlete')
    const [ex1] = await exerciseIds(athlete, 1)
    const routine = await athlete.uc.createRoutine.execute({
      name: 'Own Day',
      notes: 'Personal reminder',
      exercises: [{ exerciseId: ex1!, orderIndex: 0, sets: 3, repsMin: 8, notes: 'Slow negatives' }],
    })

    const renamed = await athlete.uc.updateRoutine.execute({ id: routine.id, name: 'Own Day v2' })
    expect(renamed.notes).toBe('Personal reminder')
    expect(renamed.exercises[0]!.notes).toBe('Slow negatives')

    const cleared = await athlete.uc.updateRoutine.execute({
      id: routine.id,
      notes: '',
      exercises: [{ exerciseId: ex1!, orderIndex: 0, sets: 3, repsMin: 8, notes: 'Faster now' }],
    })
    expect(cleared.notes).toBeNull()
    expect(cleared.exercises[0]!.notes).toBe('Faster now')
  })

  it('template notes travel with plan and routine copies', async () => {
    const coach = await createUser('NotesTplCoach', { trainer: true })
    const client = await createUser('NotesTplClient')
    await linkByEmail(coach, client)
    const [ex1] = await exerciseIds(coach, 1)
    const plan = await coach.uc.createPlan.execute({ name: 'Tpl Plan', isTemplate: true })
    const exercises = [{ exerciseId: ex1!, orderIndex: 0, sets: 3, repsMin: 8, notes: 'Elbows tucked' }]
    await coach.uc.createRoutine.execute({ name: 'Tpl A', planId: plan.id, isTemplate: true, notes: 'Plan day cue', exercises })
    const loose = await coach.uc.createRoutine.execute({ name: 'Tpl B', isTemplate: true, notes: 'Loose cue', exercises })

    await coach.uc.clonePlanToClients.execute(plan.id, [client.id])
    await coach.uc.cloneRoutineToClients.execute(loose.id, [client.id])

    const copies = await client.uc.getAllRoutines.execute()
    expect(copies.map((r) => [r.name, r.notes, r.exercises[0]!.notes]).sort()).toEqual([
      ['Tpl A', 'Plan day cue', 'Elbows tucked'],
      ['Tpl B', 'Loose cue', 'Elbows tucked'],
    ])
  })
})
