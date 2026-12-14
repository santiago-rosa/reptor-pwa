import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, ownRoutine } from './harness'
import { previousExerciseNote } from '@/domain/entities/PreviousPerformance'

describe('athlete notes per exercise (P24.3)', () => {
  it('the athlete notes an exercise mid-workout, sees it in history, and their coach sees it but cannot change it', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Legs', 2)

    const session = client.uc.startSession.execute({ routine, userId: client.id })
    session.exercises[0]!.athleteNotes = '  Seat on 4, left knee felt off  '
    session.exercises[1]!.athleteNotes = '   '
    const saved = await client.uc.finishSession.execute(session)
    expect(saved.exercises.map((e) => e.athleteNotes)).toEqual(['Seat on 4, left knee felt off', null])

    const [fromHistory] = await client.uc.getWorkoutHistory.execute()
    expect(fromHistory!.exercises[0]!.athleteNotes).toBe('Seat on 4, left knee felt off')

    const coachView = await coach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect(coachView!.exercises[0]!.athleteNotes).toBe('Seat on 4, left knee felt off')

    // Session writes are owner-only: the coach's update changes nothing
    await coach.client.from('session_exercises').update({ notes: 'Coach rewrite' }).eq('id', saved.exercises[0]!.id!)
    expect((await client.uc.getWorkoutSession.execute(saved.id))!.exercises[0]!.athleteNotes).toBe('Seat on 4, left knee felt off')

    // Re-syncing the same workout (offline retry) keeps the note
    await client.uc.finishSession.execute(saved)
    expect((await client.uc.getWorkoutSession.execute(saved.id))!.exercises[0]!.athleteNotes).toBe('Seat on 4, left knee felt off')
  })

  it('the next workout finds last time\'s note on the exercise from history (P29.2)', async () => {
    const athlete = await createUser('NoteReader')
    const routine = await ownRoutine(athlete, 'Legs', 2)
    const first = athlete.uc.startSession.execute({ routine, userId: athlete.id })
    first.exercises[0]!.athleteNotes = 'Seat on 4'
    first.startedAt = new Date(Date.now() - 2 * 86_400_000)
    first.finishedAt = new Date(Date.now() - 2 * 86_400_000 + 3_600_000)
    await athlete.uc.finishSession.execute(first)

    const next = athlete.uc.startSession.execute({ routine, userId: athlete.id })
    const history = await athlete.uc.getWorkoutHistory.execute()
    const exerciseId = routine.exercises[0]!.exerciseId
    expect(previousExerciseNote(history, exerciseId, next.id)?.notes).toBe('Seat on 4')
    expect(previousExerciseNote(history, routine.exercises[1]!.exerciseId, next.id)).toBeNull()
  })
})
