/** One coach in the admin's coaches overview (P33.2). Metadata only, never workout contents. */
export interface AdminCoach {
  id: string
  email: string
  fullName: string | null
  signedUpAt: string
  activeClients: number
  pendingInvites: number
  /** Last coaching work (a client's plan or routine, a template, or feedback); null if none yet */
  lastActivityAt: string | null
  /** False when the admin revoked Trainer Mode (P33.5): the coach stays listed so it can be restored */
  isTrainer: boolean
  /** Blocked by the admin: can't sign in (P33.5) */
  blocked: boolean
}
