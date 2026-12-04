export interface RoutineExercise {
  id?: string
  routineId?: string
  exerciseId: string
  exerciseName?: string
  orderIndex: number
  sets: number
  repsMin: number
  repsMax?: number | null
}

export interface Routine {
  id: string
  name: string
  planId?: string | null
  /** Owner of the routine (the athlete/client it belongs to) */
  userId?: string | null
  /** Author of the routine: the owner themselves or one of their trainers */
  createdBy?: string | null
  /** Display name of the author, for trainer badges */
  createdByName?: string | null
  /** A trainer's reusable template (P18.2): hidden from athlete libraries, cloned to clients */
  isTemplate?: boolean
  exercises: RoutineExercise[]
  createdAt?: string | Date
  updatedAt?: string | Date
}
