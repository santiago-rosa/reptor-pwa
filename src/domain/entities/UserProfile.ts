export interface UserProfile {
  id: string
  email: string
  fullName: string | null
  /** Trainer Mode opt-in. Every user is an athlete; trainers are athletes too. */
  isTrainer: boolean
  createdAt?: string | Date
  updatedAt?: string | Date
}
