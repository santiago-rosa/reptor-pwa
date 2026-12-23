/**
 * The admin org chart (Epic 39, P39.1): every active link in Reptor, one row per link, plus gyms,
 * coaches and athletes with no coach so empty branches still show. Metadata only.
 */
export type LinkTreeKind =
  | 'gym'
  | 'gym_owner'
  | 'gym_coach'
  | 'gym_member'
  | 'coach'
  | 'coach_client'
  | 'pending_invite'
  | 'unlinked'

export const LINK_TREE_KINDS: readonly LinkTreeKind[] = [
  'gym', 'gym_owner', 'gym_coach', 'gym_member', 'coach', 'coach_client', 'pending_invite', 'unlinked',
]

export interface LinkTreePerson {
  id: string
  email: string
  fullName: string | null
  isTrainer: boolean
  /** The admin turned their Trainer Mode off (P33.5) */
  trainerRevoked: boolean
  blocked: boolean
  /** An admin account: it can't be blocked (P39.4) */
  isAdmin: boolean
}

export interface LinkTreeRow {
  kind: LinkTreeKind
  /** `trainer_clients.id` for coach ↔ client links and pending invites; null otherwise */
  linkId: string | null
  /** Gym rows */
  org: { id: string; name: string } | null
  /** Coach ↔ client links and pending invites */
  coach: { id: string; email: string; fullName: string | null } | null
  /** The person on the link; null for a gym row, or an invite nobody has opened with an account */
  person: LinkTreePerson | null
  /** A pending email invite's address; null for a link-only invite */
  inviteEmail: string | null
  /** Gym created, joined, account signed up, or invite created (acceptance isn't recorded) */
  linkedOn: string
}

/** What the admin cuts from the org chart (P39.3). A gym's owner is never a target: change the owner instead. */
export type UnlinkTarget =
  | { kind: 'coach_client'; linkId: string }
  | { kind: 'gym'; orgId: string; userId: string }
  | { kind: 'invite'; linkId: string }
