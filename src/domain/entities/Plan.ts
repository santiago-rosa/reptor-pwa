export interface Plan {
  id: string
  name: string
  /** Owner of the plan (the athlete/client it belongs to) */
  userId?: string | null
  /** Author of the plan: the owner themselves or one of their trainers */
  createdBy?: string | null
  /** Display name of the author, for trainer badges */
  createdByName?: string | null
  /** A trainer's reusable template (P18.2): hidden from athlete libraries, cloned to clients */
  isTemplate?: boolean
  createdAt?: string | Date
  updatedAt?: string | Date
}
