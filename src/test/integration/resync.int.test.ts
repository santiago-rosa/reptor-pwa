import { describe, it, expect } from 'vitest'
import { attempt, createUser, logWorkout, ownRoutine } from './harness'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

/**
 * A failed upload is undone only when the workout is new. A re-sync of a workout already on the
 * server (an offline retry, a second try after a timeout) must never delete it (fixed 2026-12-16).
 * RPE 11 breaks `session_sets_rpe_check`, so the sets step fails after the workout and its
 * exercises were written. Saved straight through the repository: the use case would refuse it.
 */
const withBadSet = (session: WorkoutSession): WorkoutSession => ({
  ...session,
  exercises: session.exercises.map((e, i) =>
    i === 0 ? { ...e, sets: e.sets.map((s, j) => (j === 0 ? { ...s, rpe: 11 } : s)) } : e
  ),
})

describe('re-syncing a workout that is already saved', () => {
  it('keeps the saved workout when a re-sync fails, and the next good re-sync still works', async () => {
    const athlete = await createUser('Resyncer')
    const routine = await ownRoutine(athlete, 'Legs', 2)
    const saved = await logWorkout(athlete, routine, { weightKg: 100, reps: 5, rpe: 8 })

    const failure = await attempt(() => athlete.repos.sessions.save(withBadSet(saved)))
    expect(failure?.message).toMatch(/Failed to save session sets/)

    const still = await athlete.uc.getWorkoutSession.execute(saved.id!)
    expect(still).not.toBeNull()
    expect(still!.exercises).toHaveLength(2)
    expect(still!.exercises.flatMap((e) => e.sets).every((s) => s.weightKg === 100 && s.rpe === 8)).toBe(true)

    const resynced = await athlete.repos.sessions.save(saved)
    expect(resynced.id).toBe(saved.id)
  })

  it('still undoes a brand-new upload that fails, leaving nothing behind', async () => {
    const athlete = await createUser('NewUpload')
    const routine = await ownRoutine(athlete, 'Push', 1)
    const fresh = athlete.uc.startSession.execute({ routine, userId: athlete.id })
    fresh.finishedAt = new Date()
    for (const s of fresh.exercises[0]!.sets) Object.assign(s, { weightKg: 60, reps: 8, isCompleted: true })

    const failure = await attempt(() => athlete.repos.sessions.save(withBadSet(fresh)))
    expect(failure?.message).toMatch(/Failed to save session sets/)
    expect(await athlete.uc.getWorkoutSession.execute(fresh.id)).toBeNull()
    const { data } = await athlete.client.from('session_exercises').select('id').eq('session_id', fresh.id)
    expect(data).toEqual([])
  })
})
