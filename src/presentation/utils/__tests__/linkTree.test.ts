import { describe, it, expect } from 'vitest'
import type { LinkTreePerson, LinkTreeRow } from '@/domain/entities/LinkTree'
import { buildLinkTree, filterLinkTree, otherPlaces } from '../linkTree'

const person = (id: string, fullName: string | null = null, over: Partial<LinkTreePerson> = {}): LinkTreePerson => ({
  id, email: `${id}@x.test`, fullName, isTrainer: false, trainerRevoked: false, blocked: false, isAdmin: false, ...over,
})
const coachRef = (id: string, fullName: string | null = null) => ({ id, email: `${id}@x.test`, fullName })
const row = (over: Partial<LinkTreeRow>): LinkTreeRow => ({
  kind: 'unlinked', linkId: null, org: null, coach: null, person: null, inviteEmail: null, linkedOn: '2026-12-01T00:00:00Z', ...over,
})
const iron = { id: 'g1', name: 'Iron Gym' }

// A small world: Iron Gym (owner Olga, coach Gus, member Mia), an empty gym, coach Kim with clients
// Ana and Ben and two invites, Gus coaching Ana personally, and Uma with no coach
const world: LinkTreeRow[] = [
  row({ kind: 'gym', org: iron }),
  row({ kind: 'gym', org: { id: 'g2', name: 'Empty Gym' } }),
  row({ kind: 'gym_owner', org: iron, person: person('olga', 'Olga') }),
  row({ kind: 'gym_coach', org: iron, person: person('gus', 'Gus', { isTrainer: true }) }),
  row({ kind: 'gym_member', org: iron, person: person('mia', 'Mía') }),
  row({ kind: 'coach', person: person('kim', 'Kim', { isTrainer: true }) }),
  row({ kind: 'coach', person: person('gus', 'Gus', { isTrainer: true }) }),
  row({ kind: 'coach', person: person('zed', null, { isTrainer: true }) }),
  row({ kind: 'coach_client', linkId: 'l1', coach: coachRef('kim', 'Kim'), person: person('ben', 'Ben') }),
  row({ kind: 'coach_client', linkId: 'l2', coach: coachRef('kim', 'Kim'), person: person('ana', 'Ana') }),
  row({ kind: 'coach_client', linkId: 'l3', coach: coachRef('gus', 'Gus'), person: person('ana', 'Ana') }),
  row({ kind: 'pending_invite', linkId: 'i1', coach: coachRef('kim', 'Kim'), inviteEmail: 'new@mail.test', linkedOn: '2026-12-10T00:00:00Z' }),
  row({ kind: 'pending_invite', linkId: 'i2', coach: coachRef('kim', 'Kim'), linkedOn: '2026-12-11T00:00:00Z' }),
  row({ kind: 'unlinked', person: person('uma', 'Uma', { blocked: true }) }),
]

describe('buildLinkTree (P39.2)', () => {
  const tree = buildLinkTree(world)

  it('puts gyms with their owner, coaches and members, sorted, empty gyms included', () => {
    expect(tree.gyms.map((g) => g.name)).toEqual(['Empty Gym', 'Iron Gym'])
    const gym = tree.gyms[1]!
    expect(gym.owner?.label).toBe('Olga')
    expect(gym.coaches.map((n) => n.label)).toEqual(['Gus'])
    expect(gym.members.map((n) => n.label)).toEqual(['Mía'])
    expect(tree.gyms[0]).toMatchObject({ owner: null, coaches: [], members: [] })
  })

  it('puts coaches with their clients and invites; a coach with no clients too; email when there is no name', () => {
    expect(tree.coaches.map((b) => b.coach.label)).toEqual(['Gus', 'Kim', 'zed@x.test'])
    const kim = tree.coaches[1]!
    expect(kim.clients.map((n) => `${n.label}:${n.linkId}`)).toEqual(['Ana:l2', 'Ben:l1'])
    expect(kim.invites.map((i) => i.email)).toEqual([null, 'new@mail.test']) // newest first
    expect(tree.coaches[2]).toMatchObject({ clients: [], invites: [] })
  })

  it('lists athletes with no coach, with their badges', () => {
    expect(tree.unlinked.map((n) => n.label)).toEqual(['Uma'])
    expect(tree.unlinked[0]!.person.blocked).toBe(true)
  })

  it('knows where else each person is', () => {
    expect(otherPlaces(tree, 'ana', { kind: 'client', coachId: 'kim' })).toEqual([{ kind: 'client', coachId: 'gus', coachName: 'Gus' }])
    expect(otherPlaces(tree, 'gus', { kind: 'gym', gymId: 'g1' })).toEqual([{ kind: 'coaching', clients: 1 }])
    expect(otherPlaces(tree, 'gus', { kind: 'coaching' })).toEqual([{ kind: 'gym', gymId: 'g1', gymName: 'Iron Gym', role: 'coach' }])
    expect(otherPlaces(tree, 'ben', { kind: 'client', coachId: 'kim' })).toEqual([])
  })

  it('draws a coach seen only through a link (no coach row)', () => {
    const t = buildLinkTree([row({ kind: 'coach_client', linkId: 'l9', coach: coachRef('solo', 'Solo'), person: person('c', 'C') })])
    expect(t.coaches.map((b) => `${b.coach.label}:${b.clients.length}`)).toEqual(['Solo:1'])
  })

  it('an empty world has empty sections', () => {
    expect(buildLinkTree([])).toEqual({ gyms: [], coaches: [], unlinked: [], places: {} })
  })
})

describe('filterLinkTree (P39.2)', () => {
  const tree = buildLinkTree(world)

  it('keeps matching people in context, accent-insensitive', () => {
    const found = filterLinkTree(tree, 'MIA')
    expect(found.gyms.map((g) => [g.name, g.owner, g.coaches.length, g.members.map((n) => n.label)])).toEqual([['Iron Gym', null, 0, ['Mía']]])
    expect(found.coaches).toEqual([])
    expect(found.unlinked).toEqual([])
  })

  it('a client found under each of their coaches', () => {
    const found = filterLinkTree(tree, 'ana@')
    expect(found.coaches.map((b) => `${b.coach.label}:${b.clients.map((c) => c.label).join(',')}`)).toEqual(['Gus:Ana', 'Kim:Ana'])
  })

  it('a matching gym or coach keeps the whole branch', () => {
    expect(filterLinkTree(tree, 'iron').gyms[0]?.members).toHaveLength(1)
    expect(filterLinkTree(tree, 'kim').coaches[0]?.clients).toHaveLength(2)
  })

  it('finds invites by email, and a blank query changes nothing', () => {
    expect(filterLinkTree(tree, 'new@mail').coaches[0]?.invites.map((i) => i.linkId)).toEqual(['i1'])
    expect(filterLinkTree(tree, '   ')).toBe(tree)
  })
})
