import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { WorkoutSession, SessionExercise, SessionSet, SetType, SessionFeeling } from '@/domain/entities/WorkoutSession'
import type { Routine } from '@/domain/entities/Routine'
import { StartSession } from '@/domain/usecases/StartSession'
import { moveWithSupersets, toggleLinkWithNext } from '@/domain/entities/Superset'
import { FinishSession } from '@/domain/usecases/FinishSession'
import { SupabaseWorkoutSessionRepository } from '@/infrastructure/supabase/repositories/SupabaseWorkoutSessionRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'
import { useWorkoutHistoryStore } from './workoutHistoryStore'
import { useOfflineQueueStore } from './offlineQueueStore'

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true
  }
  if (err instanceof TypeError) {
    return true
  }
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err && typeof (err as { message: unknown }).message === 'string'
        ? (err as { message: string }).message
        : ''
  return /failed to fetch|network\s?error|network request failed|load failed|fetch failed|err_internet_disconnected|offline|timeout/i.test(
    message
  )
}

export interface SetUpdateData {
  weightKg?: number
  reps?: number
  rpe?: number | null
  setType?: SetType
}

export interface WorkoutSessionState {
  activeSession: WorkoutSession | null
  isSaving: boolean
  error: string | null
  _hasHydrated: boolean

  setHasHydrated: (hydrated: boolean) => void
  startFromRoutine: (routine: Routine, userId?: string | null) => void
  startEmpty: (title?: string, userId?: string | null) => void
  updateSet: (exerciseId: string, setNumber: number, data: SetUpdateData) => void
  toggleSetLogged: (exerciseId: string, setNumber: number) => void
  addSet: (exerciseId: string) => void
  removeLastSet: (exerciseId: string) => void
  addExercise: (exercise: { id: string; name: string }) => void
  /** Links the exercise at `index` with the next one into a superset, or splits them (P24.2b) */
  toggleSupersetWithNext: (index: number) => void
  /** Moves an exercise to a new position, settling its superset (P24.2c) */
  moveExercise: (from: number, to: number) => void
  /** The athlete's own note on an exercise (P24.3); cleaned when the workout is finished */
  updateExerciseNotes: (exerciseId: string, notes: string) => void
  /** "How did you feel?" (P24.4), set just before finishing; cleaned when the workout is finished */
  setFeeling: (feeling: SessionFeeling | null, note: string) => void
  finishSession: () => Promise<WorkoutSession>
  discard: () => void
}

export interface WorkoutSessionUseCases {
  startSession: StartSession
  finishSession: FinishSession
}

export const createWorkoutSessionStore = (
  usecases: WorkoutSessionUseCases,
  customStorage = idbStorage,
  enqueueOfflineSession: (session: WorkoutSession) => void = (session) =>
    useOfflineQueueStore.getState().enqueue(session),
  onSessionSaved: (session: WorkoutSession) => void = (session) =>
    useWorkoutHistoryStore.getState().upsertSession(session)
) =>
  create<WorkoutSessionState>()(
    persist(
      (set, get) => ({
        activeSession: null,
        isSaving: false,
        error: null,
        _hasHydrated: false,

        setHasHydrated: (hydrated: boolean) => {
          set({ _hasHydrated: hydrated })
        },

        startFromRoutine: (routine: Routine, userId?: string | null) => {
          const session = usecases.startSession.execute({ routine, userId })
          set({ activeSession: session, error: null })
        },

        startEmpty: (title?: string, userId?: string | null) => {
          const session = usecases.startSession.execute({ title, userId })
          set({ activeSession: session, error: null })
        },

        updateSet: (exerciseId: string, setNumber: number, data: SetUpdateData) => {
          set((state) => {
            if (!state.activeSession) return state

            const exercises = state.activeSession.exercises.map((ex) => {
              if (ex.exerciseId !== exerciseId) return ex

              const sets = ex.sets.map((s) => {
                if (s.setNumber !== setNumber) return s
                return {
                  ...s,
                  weightKg: data.weightKg !== undefined ? Math.max(0, data.weightKg) : s.weightKg,
                  reps: data.reps !== undefined ? Math.max(0, data.reps) : s.reps,
                  rpe: data.rpe !== undefined ? data.rpe : s.rpe,
                  ...(data.setType !== undefined ? { setType: data.setType } : {}),
                }
              })

              return { ...ex, sets }
            })

            return {
              activeSession: { ...state.activeSession, exercises },
            }
          })
        },

        toggleSetLogged: (exerciseId: string, setNumber: number) => {
          set((state) => {
            if (!state.activeSession) return state

            const exercises = state.activeSession.exercises.map((ex) => {
              if (ex.exerciseId !== exerciseId) return ex

              const sets = ex.sets.map((s) =>
                s.setNumber === setNumber ? { ...s, isCompleted: !s.isCompleted } : s
              )

              return { ...ex, sets }
            })

            return {
              activeSession: { ...state.activeSession, exercises },
            }
          })
        },

        addSet: (exerciseId: string) => {
          set((state) => {
            if (!state.activeSession) return state

            const exercises = state.activeSession.exercises.map((ex) => {
              if (ex.exerciseId !== exerciseId) return ex

              const lastSet = ex.sets[ex.sets.length - 1]
              const newSetNumber = ex.sets.length + 1
              const newSet: SessionSet = {
                id: crypto.randomUUID(),
                sessionExerciseId: ex.id,
                setNumber: newSetNumber,
                weightKg: lastSet ? lastSet.weightKg : 0,
                reps: lastSet ? lastSet.reps : 10,
                isCompleted: false,
              }

              return { ...ex, sets: [...ex.sets, newSet] }
            })

            return {
              activeSession: { ...state.activeSession, exercises },
            }
          })
        },

        removeLastSet: (exerciseId: string) => {
          set((state) => {
            if (!state.activeSession) return state

            const exercises = state.activeSession.exercises.map((ex) => {
              if (ex.exerciseId !== exerciseId || ex.sets.length <= 1) return ex
              return { ...ex, sets: ex.sets.slice(0, -1) }
            })

            return {
              activeSession: { ...state.activeSession, exercises },
            }
          })
        },

        toggleSupersetWithNext: (index: number) => {
          set((state) =>
            state.activeSession
              ? { activeSession: { ...state.activeSession, exercises: toggleLinkWithNext(state.activeSession.exercises, index) } }
              : state
          )
        },

        updateExerciseNotes: (exerciseId: string, notes: string) => {
          set((state) =>
            state.activeSession
              ? {
                  activeSession: {
                    ...state.activeSession,
                    exercises: state.activeSession.exercises.map((ex) => (ex.exerciseId === exerciseId ? { ...ex, athleteNotes: notes } : ex)),
                  },
                }
              : state
          )
        },

        setFeeling: (feeling: SessionFeeling | null, note: string) => {
          set((state) =>
            state.activeSession ? { activeSession: { ...state.activeSession, feeling, feelingNote: note } } : state
          )
        },

        moveExercise: (from: number, to: number) => {
          set((state) => {
            if (!state.activeSession) return state
            // orderIndex follows the new order: it's what gets saved, and what supersets are read by
            const exercises = moveWithSupersets(state.activeSession.exercises, from, to).map((e, index) => ({ ...e, orderIndex: index }))
            return { activeSession: { ...state.activeSession, exercises } }
          })
        },

        addExercise: (exercise: { id: string; name: string }) => {
          set((state) => {
            if (!state.activeSession) return state

            const exists = state.activeSession.exercises.some((e) => e.exerciseId === exercise.id)
            if (exists) return state

            const sessionExerciseId = crypto.randomUUID()
            const initialSet: SessionSet = {
              id: crypto.randomUUID(),
              sessionExerciseId,
              setNumber: 1,
              weightKg: 0,
              reps: 10,
              isCompleted: false,
            }

            const newExercise: SessionExercise = {
              id: sessionExerciseId,
              sessionId: state.activeSession.id,
              exerciseId: exercise.id,
              exerciseName: exercise.name,
              orderIndex: state.activeSession.exercises.length,
              sets: [initialSet],
            }

            return {
              activeSession: {
                ...state.activeSession,
                exercises: [...state.activeSession.exercises, newExercise],
              },
            }
          })
        },

        finishSession: async () => {
          const session = get().activeSession
          if (!session) {
            throw new Error('No active workout session to finish')
          }

          set({ isSaving: true, error: null })

          const queueLocally = () => {
            const finishedSession: WorkoutSession = {
              ...session,
              finishedAt: session.finishedAt ?? new Date(),
            }
            enqueueOfflineSession(finishedSession)
            set({ activeSession: null, isSaving: false, error: null })
            return finishedSession
          }

          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return queueLocally()
          }

          try {
            const saved = await usecases.finishSession.execute(session)
            set({ activeSession: null, isSaving: false, error: null })
            // History shows it at once, without a refetch (P22.2)
            onSessionSaved(saved)
            return saved
          } catch (err) {
            if (isNetworkError(err)) {
              return queueLocally()
            }
            const message = err instanceof Error ? err.message : 'Failed to finish session'
            set({ error: message, isSaving: false })
            throw err
          }
        },

        discard: () => {
          set({ activeSession: null, isSaving: false, error: null })
        },
      }),
      {
        name: 'workout-session',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ activeSession: state.activeSession } as WorkoutSessionState),
        onRehydrateStorage: () => (state) => {
          state?.setHasHydrated(true)
        },
      }
    )
  )

const repo = new SupabaseWorkoutSessionRepository(supabase)
export const useWorkoutSessionStore = createWorkoutSessionStore({
  startSession: new StartSession(),
  finishSession: new FinishSession(repo),
})
