import type { LinkTreePerson, LinkTreeRow } from '@/domain/entities/LinkTree'
import { normalizeSearchText } from './exerciseSearch'

/**
 * The admin org chart (P39.2): turns the flat rows of `admin_list_link_tree` (P39.1) into three
 * sections, and records every place a person appears so each node can say where else they are.
 * Plain inputs, no store reads.
 */

/** A person on one link */
export interface TreeNode {
  person: LinkTreePerson
  /** Name if set, else email */
  label: string
  linkedOn: string
  /** `trainer_clients.id` for a coach ↔ client link; null for gym rows */
  linkId: string | null
}

export interface TreeInvite {
  linkId: string
  /** null for a link-only invite */
  email: string | null
  createdOn: string
}

export interface GymBranch {
  id: string
  name: string
  createdOn: string
  owner: TreeNode | null
  coaches: TreeNode[]
  members: TreeNode[]
}

export interface CoachBranch {
  coach: TreeNode
  clients: TreeNode[]
  invites: TreeInvite[]
}

/** Where a person appears, for the "also…" badges */
export type Place =
  | { kind: 'gym'; gymId: string; gymName: string; role: 'owner' | 'coach' | 'member' }
  | { kind: 'coaching'; clients: number }
  | { kind: 'client'; coachId: string; coachName: string }

export interface LinkTree {
  gyms: GymBranch[]
  coaches: CoachBranch[]
  unlinked: TreeNode[]
  /** Every place each person appears, by person id */
  places: Record<string, Place[]>
}

/** Which place a node is drawn in, so its badges can leave that one out */
export type Here = { kind: 'gym'; gymId: string } | { kind: 'coaching' } | { kind: 'client'; coachId: string } | { kind: 'unlinked' }

export const personLabel = (p: { fullName: string | null; email: string }): string => p.fullName?.trim() || p.email

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label)

export function buildLinkTree(rows: LinkTreeRow[]): LinkTree {
  const gyms = new Map<string, GymBranch>()
  const coaches = new Map<string, CoachBranch>()
  const unlinked: TreeNode[] = []
  const places: Record<string, Place[]> = {}

  const node = (row: LinkTreeRow, person: LinkTreePerson): TreeNode => ({
    person,
    label: personLabel(person),
    linkedOn: row.linkedOn,
    linkId: row.kind === 'coach_client' ? row.linkId : null,
  })
  const addPlace = (id: string, place: Place) => (places[id] ??= []).push(place)
  const gymOf = (org: { id: string; name: string }, createdOn = '') => {
    let gym = gyms.get(org.id)
    if (!gym) {
      gym = { id: org.id, name: org.name, createdOn, owner: null, coaches: [], members: [] }
      gyms.set(org.id, gym)
    }
    if (createdOn) gym.createdOn = createdOn
    return gym
  }
  const coachOf = (coach: LinkTreePerson, linkedOn: string) => {
    let branch = coaches.get(coach.id)
    if (!branch) {
      branch = { coach: { person: coach, label: personLabel(coach), linkedOn, linkId: null }, clients: [], invites: [] }
      coaches.set(coach.id, branch)
    }
    return branch
  }
  // A coach seen only through a link (no `coach` row) still gets a branch, with what the link says
  const coachFromLink = (row: LinkTreeRow): LinkTreePerson => ({
    id: row.coach!.id,
    email: row.coach!.email,
    fullName: row.coach!.fullName,
    isTrainer: true,
    trainerRevoked: false,
    blocked: false,
    isAdmin: false,
  })

  for (const row of rows) {
    switch (row.kind) {
      case 'gym':
        if (row.org) gymOf(row.org, row.linkedOn)
        break
      case 'gym_owner':
      case 'gym_coach':
      case 'gym_member': {
        if (!row.org || !row.person) break
        const gym = gymOf(row.org)
        const role = row.kind === 'gym_owner' ? 'owner' : row.kind === 'gym_coach' ? 'coach' : 'member'
        const n = node(row, row.person)
        if (role === 'owner') gym.owner = n
        else if (role === 'coach') gym.coaches.push(n)
        else gym.members.push(n)
        addPlace(row.person.id, { kind: 'gym', gymId: gym.id, gymName: gym.name, role })
        break
      }
      case 'coach':
        if (row.person) {
          const branch = coachOf(row.person, row.linkedOn)
          // The coach row carries the full badges: prefer it over a link's partial view
          branch.coach = { ...branch.coach, person: row.person, label: personLabel(row.person), linkedOn: row.linkedOn }
        }
        break
      case 'coach_client':
        if (row.coach && row.person) {
          const branch = coachOf(coachFromLink(row), row.linkedOn)
          branch.clients.push(node(row, row.person))
          addPlace(row.person.id, { kind: 'client', coachId: row.coach.id, coachName: personLabel(row.coach) })
        }
        break
      case 'pending_invite':
        if (row.coach && row.linkId) {
          coachOf(coachFromLink(row), row.linkedOn).invites.push({
            linkId: row.linkId,
            email: row.inviteEmail ?? row.person?.email ?? null,
            createdOn: row.linkedOn,
          })
        }
        break
      case 'unlinked':
        if (row.person) unlinked.push(node(row, row.person))
        break
    }
  }

  for (const branch of coaches.values()) {
    addPlace(branch.coach.person.id, { kind: 'coaching', clients: branch.clients.length })
    branch.clients.sort(byLabel)
    branch.invites.sort((a, b) => b.createdOn.localeCompare(a.createdOn))
  }
  for (const gym of gyms.values()) {
    gym.coaches.sort(byLabel)
    gym.members.sort(byLabel)
  }

  return {
    gyms: [...gyms.values()].sort((a, b) => a.name.localeCompare(b.name)),
    coaches: [...coaches.values()].sort((a, b) => byLabel(a.coach, b.coach)),
    unlinked: unlinked.sort(byLabel),
    places,
  }
}

/** The places a person appears in other than the one being drawn */
export function otherPlaces(tree: LinkTree, personId: string, here: Here): Place[] {
  return (tree.places[personId] ?? []).filter((p) => {
    if (here.kind === 'gym') return !(p.kind === 'gym' && p.gymId === here.gymId)
    if (here.kind === 'coaching') return p.kind !== 'coaching'
    if (here.kind === 'client') return !(p.kind === 'client' && p.coachId === here.coachId)
    return true
  })
}

const matches = (q: string, ...texts: (string | null | undefined)[]) => texts.some((t) => t && normalizeSearchText(t).includes(q))
const nodeMatches = (q: string, n: TreeNode | null) => !!n && matches(q, n.person.fullName, n.person.email)

/**
 * Search by name or email (accent-insensitive). A matching gym or coach keeps their whole branch;
 * otherwise a branch keeps only its matching people. Branches with no match are dropped.
 */
export function filterLinkTree(tree: LinkTree, query: string): LinkTree {
  const q = normalizeSearchText(query)
  if (!q) return tree
  const gyms = tree.gyms.flatMap((gym) => {
    if (matches(q, gym.name)) return [gym]
    const owner = nodeMatches(q, gym.owner) ? gym.owner : null
    const coaches = gym.coaches.filter((n) => nodeMatches(q, n))
    const members = gym.members.filter((n) => nodeMatches(q, n))
    return owner || coaches.length || members.length ? [{ ...gym, owner, coaches, members }] : []
  })
  const coaches = tree.coaches.flatMap((branch) => {
    if (nodeMatches(q, branch.coach)) return [branch]
    const clients = branch.clients.filter((n) => nodeMatches(q, n))
    const invites = branch.invites.filter((i) => matches(q, i.email))
    return clients.length || invites.length ? [{ ...branch, clients, invites }] : []
  })
  return { ...tree, gyms, coaches, unlinked: tree.unlinked.filter((n) => nodeMatches(q, n)) }
}
