import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, ownRoutine } from './harness'
import { workingVolume } from '@/domain/entities/WorkoutSession'

describe('edit a finished workout (P24.5)', () => {
  it('the athlete fixes a logged workout; history, volume and the coach view all reflect it, marked as edited after review', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Legs', 2)

    const started = client.uc.startSession.execute({ routine, userId: client.id })
    for (const ex of started.exercises) for (const set of ex.sets) Object.assign(set, { weightKg: 100, reps: 5, isCompleted: true })
    const saved = await client.uc.finishSession.execute(started)
    await coach.uc.reviewClientSession.execute({ sessionId: saved.id, feedback: 'Nice', reviewed: true })
    const reviewed = (await client.uc.getWorkoutSession.execute(saved.id))!
    expect(reviewed.editedAt).toBeNull()

    // Fix a typo in set 1, drop the last set of exercise 1, add a set to exercise 2, rename, rate
    const [first, second] = reviewed.exercises
    const edited = await client.uc.editFinishedSession.execute({
      ...reviewed,
      title: 'Legs (fixed)',
      feeling: 3,
      exercises: [
        { ...first!, athleteNotes: 'Belt on', sets: [{ ...first!.sets[0]!, weightKg: 102.5 }, ...first!.sets.slice(1, -1)] },
        { ...second!, sets: [...second!.sets, { setNumber: 99, weightKg: 60, reps: 10, isCompleted: true, setType: 'drop' }] },
      ],
    })
    expect(edited.title).toBe('Legs (fixed)')
    expect(edited.feeling).toBe(3)
    expect(edited.editedAt).not.toBeNull()
    expect(new Date(edited.editedAt!).getTime()).toBeGreaterThan(new Date(edited.reviewedAt!).getTime())
    expect(edited.exercises[0]!.sets.map((s) => [s.setNumber, s.weightKg])).toEqual(
      first!.sets.slice(0, -1).map((_, i) => [i + 1, i === 0 ? 102.5 : 100])
    )
    expect(edited.exercises[0]!.athleteNotes).toBe('Belt on')
    const added = edited.exercises[1]!.sets.at(-1)!
    expect([added.setNumber, added.weightKg, added.setType]).toEqual([second!.sets.length + 1, 60, 'drop'])
    expect(workingVolume(edited.exercises[1]!.sets)).toBe(second!.sets.length * 500 + 600)

    const [fromHistory] = await client.uc.getWorkoutHistory.execute()
    expect(fromHistory!.title).toBe('Legs (fixed)')
    const coachView = (await coach.uc.getWorkoutSession.execute(saved.id, client.id))!
    expect([coachView.title, coachView.exercises[0]!.sets[0]!.weightKg, coachView.editedAt]).toEqual(['Legs (fixed)', 102.5, edited.editedAt])
  })

  it('a refused edit changes nothing, and the workout is never lost', async () => {
    const client = await createUser('Client')
    const routine = await ownRoutine(client, 'Push', 1)
    const saved = await client.uc.finishSession.execute(client.uc.startSession.execute({ routine, userId: client.id }))
    const ex = saved.exercises[0]!

    // An RPE the database refuses, sent straight to the RPC (past the app's own checks)
    const { error } = await client.client.rpc('edit_finished_session', {
      p_session_id: saved.id, p_title: 'Changed', p_feeling: null, p_feeling_note: null,
      p_exercises: [{ id: ex.id, sets: [{ id: ex.sets[0]!.id, weight_kg: 10, reps: 1, rpe: 11, is_completed: true }] }],
    })
    expect(error).not.toBeNull()

    const after = (await client.uc.getWorkoutSession.execute(saved.id))!
    expect(after.title).toBe(saved.title)
    expect(after.editedAt).toBeNull()
    expect(after.exercises[0]!.sets).toEqual(saved.exercises[0]!.sets)
  })

  it('a coach can read the workout but not edit it', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Pull', 1)
    const saved = await client.uc.finishSession.execute(client.uc.startSession.execute({ routine, userId: client.id }))

    const asCoach = (await coach.uc.getWorkoutSession.execute(saved.id, client.id))!
    await expect(coach.uc.editFinishedSession.execute({ ...asCoach, title: 'Coach edit' })).rejects.toThrow('Workout not found')
    expect((await client.uc.getWorkoutSession.execute(saved.id))!.title).toBe(saved.title)
  })
})
