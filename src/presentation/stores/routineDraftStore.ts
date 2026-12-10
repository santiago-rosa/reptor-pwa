import { create } from 'zustand'
import { DURATION_SECONDS_MAX, type Routine } from '@/domain/entities/Routine'
import { moveWithSupersets, toggleLinkWithNext } from '@/domain/entities/Superset'
import type { CreateRoutineExerciseInput } from '@/domain/repositories/IRoutineRepository'

export interface DraftExercise {
  exerciseId: string
  exerciseName: string
  /** The catalog's Spanish name (P25.1), for display only */
  exerciseNameEs?: string
  order: number
  sets: number
  repsMin: number
  repsMax?: number | null
  /** Coaching cue for this exercise (P20.1); empty or missing when none */
  notes?: string
  /** Superset group (P24.2); kept so editing a routine never drops its grouping */
  supersetGroup?: number | null
  /** Timed target in seconds (P27.3); null or missing = reps. The reps stay in the draft while timed. */
  targetSeconds?: number | null
}

/**
 * Whose routine the draft is for: `null` = the signed-in athlete's own library,
 * a client id = a trainer building for that client. Keeps an unfinished draft
 * from leaking between the athlete builder and a client's builder.
 */
export type DraftScope = string | null

export interface RoutineDraftState {
  routineId: string | null
  scope: DraftScope
  name: string
  planId: string | null
  /** Coaching notes for the whole routine (P20.1); '' when none */
  notes: string
  exercises: DraftExercise[]
  setName: (name: string) => void
  setNotes: (notes: string) => void
  updateExerciseNotes: (exerciseId: string, notes: string) => void
  setPlanId: (planId: string | null) => void
  addExercises: (exercises: Array<{ id: string; name: string; nameEs?: string }>) => void
  removeExercise: (exerciseId: string) => void
  updateExerciseSets: (exerciseId: string, sets: number) => void
  updateExerciseReps: (exerciseId: string, repsMin: number, repsMax?: number | null) => void
  /** Sets a timed target in seconds, or null to go back to reps (P27.3) */
  updateExerciseTarget: (exerciseId: string, targetSeconds: number | null) => void
  /** Links the exercise at `index` with the next one into a superset, or splits them (P24.2b) */
  toggleSupersetWithNext: (index: number) => void
  /** Moves an exercise to a new position, settling its superset (P24.2c) */
  moveExercise: (from: number, to: number) => void
  loadFromRoutine: (routine: Routine, scope?: DraftScope) => void
  /** Keep an in-progress new draft for `scope` (e.g. returning from the picker), else start a clean one. */
  startNewDraft: (scope: DraftScope, defaults?: { planId?: string | null }) => void
  reset: () => void
}

const initialState = {
  routineId: null,
  scope: null as DraftScope,
  name: '',
  planId: null,
  notes: '',
  exercises: [] as DraftExercise[],
}

/** The draft's exercises as save input, in order (notes are cleaned by the use cases). */
export function draftExercisesToInput(exercises: DraftExercise[]): CreateRoutineExerciseInput[] {
  return exercises.map((e, index) => ({
    exerciseId: e.exerciseId,
    orderIndex: index,
    sets: e.sets,
    repsMin: e.repsMin,
    repsMax: e.repsMax ?? null,
    notes: e.notes ?? '',
    supersetGroup: e.supersetGroup ?? null,
    targetSeconds: e.targetSeconds ?? null,
  }))
}

export const useRoutineDraftStore = create<RoutineDraftState>((set, get) => ({
  ...initialState,

  setName: (name: string) => set({ name }),

  setNotes: (notes: string) => set({ notes }),

  updateExerciseNotes: (exerciseId: string, notes: string) =>
    set((state) => ({
      exercises: state.exercises.map((e) => (e.exerciseId === exerciseId ? { ...e, notes } : e)),
    })),

  setPlanId: (planId: string | null) => set({ planId }),

  addExercises: (newExercises: Array<{ id: string; name: string; nameEs?: string }>) =>
    set((state) => {
      const existingIds = new Set(state.exercises.map((e) => e.exerciseId))
      const toAdd = newExercises.filter((e) => !existingIds.has(e.id))

      if (toAdd.length === 0) return state

      let currentOrder = state.exercises.length
      const added: DraftExercise[] = toAdd.map((e) => ({
        exerciseId: e.id,
        exerciseName: e.name,
        ...(e.nameEs ? { exerciseNameEs: e.nameEs } : {}),
        order: currentOrder++,
        sets: 3,
        repsMin: 8,
        repsMax: 12,
        notes: '',
      }))

      return {
        exercises: [...state.exercises, ...added],
      }
    }),

  removeExercise: (exerciseId: string) =>
    set((state) => ({
      exercises: state.exercises
        .filter((e) => e.exerciseId !== exerciseId)
        .map((e, index) => ({ ...e, order: index })),
    })),

  updateExerciseSets: (exerciseId: string, sets: number) =>
    set((state) => ({
      exercises: state.exercises.map((e) =>
        e.exerciseId === exerciseId
          ? { ...e, sets: Math.max(1, Math.min(10, sets)) }
          : e
      ),
    })),

  updateExerciseReps: (exerciseId: string, repsMin: number, repsMax?: number | null) =>
    set((state) => ({
      exercises: state.exercises.map((e) =>
        e.exerciseId === exerciseId
          ? { ...e, repsMin: Math.max(1, repsMin), repsMax: repsMax ?? null }
          : e
      ),
    })),

  updateExerciseTarget: (exerciseId: string, targetSeconds: number | null) =>
    set((state) => ({
      exercises: state.exercises.map((e) =>
        e.exerciseId === exerciseId
          ? { ...e, targetSeconds: targetSeconds === null ? null : Math.max(1, Math.min(DURATION_SECONDS_MAX, Math.round(targetSeconds))) }
          : e
      ),
    })),

  toggleSupersetWithNext: (index: number) =>
    set((state) => ({ exercises: toggleLinkWithNext(state.exercises, index) })),

  moveExercise: (from: number, to: number) =>
    set((state) => ({
      exercises: moveWithSupersets(state.exercises, from, to).map((e, index) => ({ ...e, order: index })),
    })),

  loadFromRoutine: (routine: Routine, scope: DraftScope = null) =>
    set({
      routineId: routine.id,
      scope,
      name: routine.name,
      planId: routine.planId ?? null,
      notes: routine.notes ?? '',
      exercises: routine.exercises.map((re, index) => ({
        exerciseId: re.exerciseId,
        // Empty when unknown: the screens show the translated "Exercise" (P25.2)
        exerciseName: re.exerciseName ?? '',
        ...(re.exerciseNameEs ? { exerciseNameEs: re.exerciseNameEs } : {}),
        order: re.orderIndex ?? index,
        sets: re.sets,
        // A timed exercise's reps are only a placeholder: switching it back to reps offers 8–12
        repsMin: re.targetSeconds != null ? 8 : re.repsMin,
        repsMax: re.targetSeconds != null ? 12 : re.repsMax ?? null,
        notes: re.notes ?? '',
        supersetGroup: re.supersetGroup ?? null,
        targetSeconds: re.targetSeconds ?? null,
      })),
    }),

  startNewDraft: (scope: DraftScope, defaults?: { planId?: string | null }) => {
    const { routineId, scope: current } = get()
    if (routineId === null && current === scope) return
    set({ ...initialState, scope, planId: defaults?.planId ?? null })
  },

  reset: () => set(initialState),
}))
