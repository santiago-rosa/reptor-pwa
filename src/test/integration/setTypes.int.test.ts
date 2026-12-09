import { describe, it, expect } from 'vitest'
import { createUser, linkByEmail, ownRoutine } from './harness'
import { getExerciseProgressData } from '@/presentation/utils/exerciseProgress'
import { volumeSince } from '@/presentation/utils/clientDetail'
import type { SetType } from '@/domain/entities/WorkoutSession'

describe('set types (P24.1)', () => {
  it('the athlete logs warm-up / failure / drop sets; history, progress and the coach agree, warm-ups add no volume', async () => {
    const coach = await createUser('Coach', { trainer: true })
    const client = await createUser('Client')
    await linkByEmail(coach, client)
    const routine = await ownRoutine(client, 'Legs', 1) // 1 exercise × 3 sets

    const session = client.uc.startSession.execute({ routine, userId: client.id })
    const startedAt = new Date(Date.now() - 3_600_000)
    session.startedAt = startedAt
    session.finishedAt = new Date(startedAt.getTime() + 45 * 60_000)
    const exercise = session.exercises[0]!
    exercise.sets.push({ ...exercise.sets[2]!, id: crypto.randomUUID(), setNumber: 4 })
    const plan: [number, number, SetType | undefined][] = [[120, 3, 'warmup'], [100, 5, undefined], [100, 3, 'failure'], [70, 8, 'drop']]
    exercise.sets.forEach((set, i) => {
      const [weightKg, reps, setType] = plan[i]!
      Object.assign(set, { weightKg, reps, isCompleted: true })
      if (setType) set.setType = setType
    })
    const saved = await client.uc.finishSession.execute(session)
    const expectedTypes = ['warmup', 'normal', 'failure', 'drop']
    expect(saved.exercises[0]!.sets.map((s) => s.setType)).toEqual(expectedTypes)

    // History (athlete) and the coach's view read the same types back
    const history = await client.uc.getWorkoutHistory.execute()
    expect(history[0]!.exercises[0]!.sets.map((s) => s.setType)).toEqual(expectedTypes)
    const coachView = await coach.uc.getWorkoutSession.execute(saved.id, client.id)
    expect(coachView!.exercises[0]!.sets.map((s) => s.setType)).toEqual(expectedTypes)

    // Warm-ups don't inflate volume or the max: the 120 kg warm-up is ignored
    const workingVolume = 100 * 5 + 100 * 3 + 70 * 8
    expect(getExerciseProgressData(history, exercise.exerciseId)).toMatchObject([{ maxWeight: 100, totalVolume: workingVolume }])
    expect(volumeSince(history, 7)).toBe(workingVolume)
    const [stats] = await coach.uc.getClientStats.execute()
    expect(stats).toMatchObject({ clientId: client.id, volumeLast7Days: workingVolume })

    // Re-syncing the same workout (offline retry) keeps every type
    await client.uc.finishSession.execute(saved)
    expect((await client.uc.getWorkoutSession.execute(saved.id))!.exercises[0]!.sets.map((s) => s.setType)).toEqual(expectedTypes)
  })
})
