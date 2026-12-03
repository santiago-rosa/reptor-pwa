import { create } from 'zustand'
import type { Routine } from '@/domain/entities/Routine'

export interface DraftExercise {
  exerciseId: string
  exerciseName: string
  order: number
  sets: number
  repsMin: number
  repsMax?: number | null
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
  exercises: DraftExercise[]
  setName: (name: string) => void
  setPlanId: (planId: string | null) => void
  addExercises: (exercises: Array<{ id: string; name: string }>) => void
  removeExercise: (exerciseId: string) => void
  updateExerciseSets: (exerciseId: string, sets: number) => void
  updateExerciseReps: (exerciseId: string, repsMin: number, repsMax?: number | null) => void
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
  exercises: [] as DraftExercise[],
}

export const useRoutineDraftStore = create<RoutineDraftState>((set, get) => ({
  ...initialState,

  setName: (name: string) => set({ name }),

  setPlanId: (planId: string | null) => set({ planId }),

  addExercises: (newExercises: Array<{ id: string; name: string }>) =>
    set((state) => {
      const existingIds = new Set(state.exercises.map((e) => e.exerciseId))
      const toAdd = newExercises.filter((e) => !existingIds.has(e.id))

      if (toAdd.length === 0) return state

      let currentOrder = state.exercises.length
      const added: DraftExercise[] = toAdd.map((e) => ({
        exerciseId: e.id,
        exerciseName: e.name,
        order: currentOrder++,
        sets: 3,
        repsMin: 8,
        repsMax: 12,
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

  loadFromRoutine: (routine: Routine, scope: DraftScope = null) =>
    set({
      routineId: routine.id,
      scope,
      name: routine.name,
      planId: routine.planId ?? null,
      exercises: routine.exercises.map((re, index) => ({
        exerciseId: re.exerciseId,
        exerciseName: re.exerciseName ?? 'Exercise',
        order: re.orderIndex ?? index,
        sets: re.sets,
        repsMin: re.repsMin,
        repsMax: re.repsMax ?? null,
      })),
    }),

  startNewDraft: (scope: DraftScope, defaults?: { planId?: string | null }) => {
    const { routineId, scope: current } = get()
    if (routineId === null && current === scope) return
    set({ ...initialState, scope, planId: defaults?.planId ?? null })
  },

  reset: () => set(initialState),
}))
