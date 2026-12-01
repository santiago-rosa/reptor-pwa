export interface Plan {
  id: string
  name: string
  /** Owner of the plan (the athlete/client it belongs to) */
  userId?: string | null
  /** Author of the plan: the owner themselves or one of their trainers */
  createdBy?: string | null
  /** Display name of the author, for trainer badges */
  createdByName?: string | null
  createdAt?: string | Date
  updatedAt?: string | Date
}
