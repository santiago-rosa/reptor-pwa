import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, ownRoutine } from './harness'

describe('"How did you feel?" (P24.4)', () => {
  it('the athlete rates a workout when finishing, sees it in history, and their coach sees it but cannot change it', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Legs', 1)

    const session = client.uc.startSession.execute({ routine, userId: client.id })
    const saved = await client.uc.finishSession.execute({ ...session, feeling: 2, feelingNote: '  Slept badly  ' })
    expect([saved.feeling, saved.feelingNote]).toEqual([2, 'Slept badly'])

    const [fromHistory] = await client.uc.getWorkoutHistory.execute()
    expect([fromHistory!.feeling, fromHistory!.feelingNote]).toEqual([2, 'Slept badly'])

    const coachView = await coach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect([coachView!.feeling, coachView!.feelingNote]).toEqual([2, 'Slept badly'])

    // Session writes are owner-only: the coach's update changes nothing
    await coach.client.from('workout_sessions').update({ feeling: 5, feeling_note: 'Coach rewrite' }).eq('id', saved.id)
    const afterCoach = await client.uc.getWorkoutSession.execute(saved.id)
    expect([afterCoach!.feeling, afterCoach!.feelingNote]).toEqual([2, 'Slept badly'])

    // The coach's review (P20.2) and the athlete's rating live side by side
    await coach.uc.reviewClientSession.execute({ sessionId: saved.id, feedback: 'Rest more', reviewed: true })
    const reviewed = await client.uc.getWorkoutSession.execute(saved.id)
    expect([reviewed!.feeling, reviewed!.trainerFeedback]).toEqual([2, 'Rest more'])

    // Re-syncing the same workout (offline retry) keeps the rating
    await client.uc.finishSession.execute(reviewed!)
    expect((await client.uc.getWorkoutSession.execute(saved.id))!.feeling).toBe(2)
  })

  it('a workout finished without rating it saves with no rating', async () => {
    const client = await createUser('Client')
    const routine = await ownRoutine(client, 'Push', 1)
    const saved = await client.uc.finishSession.execute(client.uc.startSession.execute({ routine, userId: client.id }))
    expect([saved.feeling, saved.feelingNote]).toEqual([null, null])
  })
})
