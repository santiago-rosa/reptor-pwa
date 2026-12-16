import { describe, it, expect } from 'vitest'
import { attempt, createUser, logWorkout, ownRoutine } from './harness'
import { getExerciseProgressData, getLoggedExercises } from '@/presentation/utils/exerciseProgress'

describe('athlete core flows', () => {
  it('new users get a profile from the auth trigger and can rename themselves', async () => {
    const athlete = await createUser('Athlete')
    const profile = await athlete.uc.getCurrentProfile.execute()
    expect(profile).toMatchObject({ id: athlete.id, email: athlete.email, fullName: 'Athlete Tester', isTrainer: false })

    const renamed = await athlete.uc.updateProfile.execute({ fullName: 'Ana Lift' })
    expect(renamed.fullName).toBe('Ana Lift')

    // Only full_name is writable: the email column is refused (and is_trainer since P35.1)
    const { error } = await athlete.client.from('profiles').update({ email: 'spoof@test.local' }).eq('id', athlete.id)
    expect(error).not.toBeNull()
    expect((await athlete.uc.getCurrentProfile.execute())?.email).toBe(athlete.email)
  })

  it('creates a plan with a routine, files and unfiles it', async () => {
    const athlete = await createUser('Athlete')
    const plan = await athlete.uc.createPlan.execute({ name: 'Strength Block' })
    expect(plan).toMatchObject({ name: 'Strength Block', userId: athlete.id, createdBy: athlete.id, isTemplate: false })

    const routine = await ownRoutine(athlete, 'Push Day', 2, plan.id)
    expect(routine.planId).toBe(plan.id)
    expect(routine.createdBy).toBe(athlete.id)
    expect(routine.exercises).toHaveLength(2)
    expect(routine.exercises.every((e) => e.exerciseName)).toBe(true)

    await athlete.uc.assignRoutineToPlan.execute(routine.id, null)
    const [loose] = await athlete.uc.getAllRoutines.execute()
    expect(loose?.planId).toBeNull()

    const updated = await athlete.uc.updateRoutine.execute({
      id: routine.id,
      name: 'Push Day v2',
      exercises: [{ exerciseId: routine.exercises[0]!.exerciseId, orderIndex: 0, sets: 5, repsMin: 5, repsMax: null }],
    })
    expect(updated.name).toBe('Push Day v2')
    expect(updated.exercises).toMatchObject([{ sets: 5, repsMin: 5, repsMax: null }])

    await athlete.uc.deleteRoutine.execute(routine.id)
    await athlete.uc.deletePlan.execute(plan.id)
    expect(await athlete.uc.getAllRoutines.execute()).toEqual([])
    expect(await athlete.uc.getAllPlans.execute()).toEqual([])
  })

  it('logs a workout from a routine; history and progress read it back', async () => {
    const athlete = await createUser('Athlete')
    const routine = await ownRoutine(athlete, 'Legs', 2)

    await logWorkout(athlete, routine, { startedAt: new Date(Date.now() - 3 * 86_400_000), weightKg: 80, reps: 8, rpe: 7 })
    const latest = await logWorkout(athlete, routine, { weightKg: 90, reps: 6, rpe: 9 })

    const history = await athlete.uc.getWorkoutHistory.execute()
    expect(history).toHaveLength(2)
    expect(history[0]!.id).toBe(latest.id) // newest first
    expect(history[0]!.routineId).toBe(routine.id)
    expect(history[0]!.finishedAt).toBeTruthy()
    expect(history[0]!.exercises[0]!.sets).toHaveLength(3)
    expect(history[0]!.exercises[0]!.sets[0]).toMatchObject({ setNumber: 1, weightKg: 90, reps: 6, rpe: 9, isCompleted: true })

    const detail = await athlete.uc.getWorkoutSession.execute(latest.id)
    expect(detail?.exercises.map((e) => e.exerciseId)).toEqual(routine.exercises.map((e) => e.exerciseId))

    const firstExercise = routine.exercises[0]!.exerciseId
    expect(getLoggedExercises(history).map((e) => e.id)).toContain(firstExercise)
    expect(getExerciseProgressData(history, firstExercise)).toMatchObject([
      { maxWeight: 80, totalVolume: 80 * 8 * 3 },
      { maxWeight: 90, totalVolume: 90 * 6 * 3 },
    ])
  })

  it('saves a past workout as a new routine', async () => {
    const athlete = await createUser('Athlete')
    const source = await ownRoutine(athlete, 'Upper', 2)
    const session = await logWorkout(athlete, source, { reps: 10 })
    const [past] = await athlete.uc.getWorkoutHistory.execute()
    expect(past?.id).toBe(session.id)

    // Same mapping as SaveAsRoutineModal: one routine exercise per logged exercise, rep range from the sets
    const saved = await athlete.uc.createRoutine.execute({
      name: 'Upper (from history)',
      exercises: past!.exercises.map((ex, index) => {
        const reps = ex.sets.map((s) => s.reps).filter((r) => r > 0)
        const min = Math.min(...reps)
        const max = Math.max(...reps)
        return { exerciseId: ex.exerciseId, orderIndex: index, sets: ex.sets.length, repsMin: min, repsMax: max > min ? max : null }
      }),
    })
    expect(saved.exercises).toMatchObject(source.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: 3, repsMin: 10, repsMax: null })))
    expect((await athlete.uc.getAllRoutines.execute()).map((r) => r.name)).toEqual(['Upper (from history)', 'Upper'])
  })

  it("a stranger can't read or write anything of the athlete's", async () => {
    const athlete = await createUser('Athlete')
    const stranger = await createUser('Stranger')
    const plan = await athlete.uc.createPlan.execute({ name: 'Private' })
    const routine = await ownRoutine(athlete, 'Private Routine', 1, plan.id)
    await logWorkout(athlete, routine)

    expect(await stranger.uc.getAllPlans.execute(athlete.id)).toEqual([])
    expect(await stranger.uc.getAllRoutines.execute(athlete.id)).toEqual([])
    expect(await stranger.uc.getWorkoutHistory.execute(athlete.id)).toEqual([])
    const { data: profiles } = await stranger.client.from('profiles').select('id').eq('id', athlete.id)
    expect(profiles).toEqual([])

    expect(await attempt(() => stranger.uc.createPlan.execute({ name: 'Planted', userId: athlete.id }))).not.toBeNull()
    await attempt(() => stranger.uc.updateRoutine.execute({ id: routine.id, name: 'Hacked', targetUserId: athlete.id }))
    await attempt(() => stranger.uc.deletePlan.execute(plan.id, athlete.id))
    expect((await athlete.uc.getAllPlans.execute()).map((p) => p.name)).toEqual(['Private'])
    expect((await athlete.uc.getAllRoutines.execute()).map((r) => r.name)).toEqual(['Private Routine'])
  })

  it('the database stamps created_by and refuses to move rows to another owner', async () => {
    const athlete = await createUser('Athlete')
    const other = await createUser('Other')

    const { data, error } = await athlete.client
      .from('plans')
      .insert({ name: 'Spoofed', user_id: athlete.id, created_by: other.id })
      .select('created_by')
      .single()
    expect(error).toBeNull()
    expect(data?.created_by).toBe(athlete.id)

    const plan = await athlete.uc.createPlan.execute({ name: 'Mine' })
    const moved = await athlete.client.from('plans').update({ user_id: other.id }).eq('id', plan.id)
    expect(moved.error).not.toBeNull()
  })
})
