import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByEmail, logWorkout, ownRoutine } from './harness'

/** P20.2: a coach reviews a client's workout through the RPC; nobody writes the review another way. */
describe('session review (P20.2)', () => {
  it('a coach leaves feedback and marks the workout reviewed; the client reads it, attributed', async () => {
    const coach = await createUser('ReviewCoach', { trainer: true })
    const client = await createUser('ReviewClient')
    const link = await linkByEmail(coach, client)
    const workout = await logWorkout(client, await ownRoutine(client))

    const review = await coach.uc.reviewClientSession.execute({ sessionId: workout.id, feedback: '  Great depth  ', reviewed: true })
    expect(review).toMatchObject({ trainerFeedback: 'Great depth', reviewedBy: coach.id })
    expect(review.reviewedAt).not.toBeNull()

    const seen = await client.uc.getWorkoutSession.execute(workout.id)
    expect(seen).toMatchObject({ trainerFeedback: 'Great depth', reviewedBy: coach.id, reviewerName: expect.any(String) })
    expect((await client.uc.getWorkoutHistory.execute())[0]?.reviewedAt).not.toBeNull()

    // Unmarking keeps the feedback
    const unmarked = await coach.uc.reviewClientSession.execute({ sessionId: workout.id, feedback: 'Great depth', reviewed: false })
    expect(unmarked).toMatchObject({ trainerFeedback: 'Great depth', reviewedAt: null })

    // The client cannot forge or clear it; an offline re-sync of the workout leaves it alone
    const forged = await client.client.from('workout_sessions').update({ trainer_feedback: 'Forged' }).eq('id', workout.id)
    expect(forged.error?.code).toBe('42501')
    await client.uc.finishSession.execute({ ...workout, title: 'Synced again' })
    expect(await client.uc.getWorkoutSession.execute(workout.id)).toMatchObject({ title: 'Synced again', trainerFeedback: 'Great depth' })

    // After the client disconnects, the ex-coach still reads it but can no longer review
    await client.uc.archiveLink.execute(link.id)
    expect(await coach.uc.getWorkoutSession.execute(workout.id, client.id)).toMatchObject({ trainerFeedback: 'Great depth' })
    expect(await attempt(() => coach.uc.reviewClientSession.execute({ sessionId: workout.id, feedback: 'Late', reviewed: true }))).toMatchObject({
      message: 'Workout not found',
    })
  })

  it('strangers and the athlete themself cannot review', async () => {
    const athlete = await createUser('ReviewSelf')
    const stranger = await createUser('ReviewStranger', { trainer: true })
    const workout = await logWorkout(athlete, await ownRoutine(athlete))

    for (const who of [athlete, stranger]) {
      expect(await attempt(() => who.uc.reviewClientSession.execute({ sessionId: workout.id, feedback: 'Nice', reviewed: true }))).toMatchObject({
        message: 'Workout not found',
      })
    }
    expect(await athlete.uc.getWorkoutSession.execute(workout.id)).toMatchObject({ trainerFeedback: null, reviewedAt: null })
  })
})
