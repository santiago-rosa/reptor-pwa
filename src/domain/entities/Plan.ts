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
  /** The gym this is a gym plan of (P36.4a); absent on personal items */
  orgId?: string | null
  /** The gym's name, for the athlete's gym badge; null once the member has left the gym */
  orgName?: string | null
  createdAt?: string | Date
  updatedAt?: string | Date
}
