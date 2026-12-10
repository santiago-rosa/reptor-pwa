import type { Routine } from '../entities/Routine'
import type { WorkoutSession, SessionExercise, SessionSet } from '../entities/WorkoutSession'

export interface StartSessionInput {
  title?: string
  routine?: Routine | null
  userId?: string | null
}

export class StartSession {
  execute(input?: StartSessionInput): WorkoutSession {
    const routine = input?.routine
    const title = input?.title || routine?.name || 'Quick Workout'
    const sessionId = crypto.randomUUID()

    const exercises: SessionExercise[] = (routine?.exercises ?? []).map((re, exIndex) => {
      const sessionExerciseId = crypto.randomUUID()
      // A timed exercise (P27.3) starts each set at its target seconds, as a reps one starts at its target reps
      const targetSeconds = re.targetSeconds ?? null
      const sets: SessionSet[] = Array.from({ length: Math.max(1, re.sets) }, (_, setIndex) => ({
        id: crypto.randomUUID(),
        sessionExerciseId,
        setNumber: setIndex + 1,
        weightKg: 0,
        reps: targetSeconds !== null ? 0 : re.repsMin || 0,
        ...(targetSeconds !== null ? { durationSeconds: targetSeconds } : {}),
        isCompleted: false,
        // A suggestion: last time's values replace it once history is at hand (prefillFromHistory, P27.4)
        prefilled: true,
      }))

      return {
        id: sessionExerciseId,
        sessionId,
        exerciseId: re.exerciseId,
        exerciseName: re.exerciseName,
        ...(re.exerciseNameEs ? { exerciseNameEs: re.exerciseNameEs } : {}),
        orderIndex: exIndex,
        sets,
        repTargetMin: targetSeconds !== null ? null : re.repsMin,
        repTargetMax: targetSeconds !== null ? null : re.repsMax ?? null,
        targetSeconds,
        // Copied so the cues work offline and survive a resume, even if the routine changes
        routineNotes: re.notes ?? null,
        supersetGroup: re.supersetGroup ?? null,
      }
    })

    return {
      id: sessionId,
      title,
      routineId: routine?.id ?? null,
      userId: input?.userId ?? null,
      startedAt: new Date(),
      finishedAt: null,
      routineNotes: routine?.notes ?? null,
      exercises,
    }
  }
}
