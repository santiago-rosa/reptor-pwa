import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Exercise } from '@/domain/entities/Exercise'
import { GetAllExercises } from '@/domain/usecases/GetAllExercises'
import { SupabaseExerciseRepository } from '@/infrastructure/supabase/repositories/SupabaseExerciseRepository'
import { supabase } from '@/infrastructure/supabase/client'
import { idbStorage } from './idbStorage'

export interface ExerciseState {
  exercises: Exercise[]
  loading: boolean
  error: string | null
  hasFetched: boolean
  fetchExercises: (force?: boolean) => Promise<void>
}

export const createExerciseStore = (
  getAllExercisesUseCase: GetAllExercises,
  customStorage = idbStorage
) =>
  create<ExerciseState>()(
    persist(
      (set, get) => ({
        exercises: [],
        loading: false,
        error: null,
        hasFetched: false,
        fetchExercises: async (force = false) => {
          if (!force && get().hasFetched && get().exercises.length > 0) {
            return
          }

          set({ loading: true, error: null })
          try {
            const exercises = await getAllExercisesUseCase.execute()
            set({ exercises, loading: false, error: null, hasFetched: true })
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to fetch exercises'
            set((state) => ({
              error: state.exercises.length > 0 ? null : message,
              loading: false,
            }))
          }
        },
      }),
      {
        name: 'exercises-cache',
        storage: createJSONStorage(() => customStorage),
        partialize: (state) => ({ exercises: state.exercises } as ExerciseState),
      }
    )
  )

const defaultRepository = new SupabaseExerciseRepository(supabase)
const defaultGetAllExercises = new GetAllExercises(defaultRepository)

export const useExerciseStore = createExerciseStore(defaultGetAllExercises)
