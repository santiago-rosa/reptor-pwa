import { describe, it, expect } from 'vitest'
import { DEFAULT_PAYMENT_SETTINGS, type ClientCharge, type ClientFee, type ClientPayment, type MyCharge } from '@/domain/entities/ClientPayments'
import { myCoachCards, oldestOpenCharge, paymentGroups, type PaymentData } from '../clientPayments'

const today = '2026-12-28'
const fee = (clientId: string, over: Partial<ClientFee> = {}): ClientFee => ({
  clientId, amount: null, dueDay: null, startMonth: '2026-01-01', paused: false, ...over,
})
const charge = (id: string, clientId: string, dueDate: string, amount = 1000): ClientCharge => ({
  id, clientId, kind: 'monthly', month: `${dueDate.slice(0, 7)}-01`, description: null, amount, dueDate,
})
const pay = (chargeId: string, clientId: string, amount: number): ClientPayment => ({
  id: `p-${chargeId}`, chargeId, clientId, amount, paidOn: today, method: 'cash', note: null,
})
const client = (clientId: string, former = false) => ({ clientId, name: clientId, former })

// Grace 5 days: due on the 10th is overdue from the 16th
const data: PaymentData = {
  settings: { ...DEFAULT_PAYMENT_SETTINGS, defaultFee: 1000, graceDays: 5 },
  fees: {
    late: fee('late'),
    later: fee('later'),
    due: fee('due'),
    paid: fee('paid'),
    paused: fee('paused', { paused: true }),
    gone: fee('gone'),
    gonePaid: fee('gonePaid'),
  },
  charges: [
    charge('l1', 'late', '2026-12-10'),
    charge('r1', 'later', '2026-11-10'),
    charge('r2', 'later', '2026-12-10', 500),
    charge('d1', 'due', '2026-12-30'),
    charge('p1', 'paid', '2026-12-10'),
    charge('g1', 'gone', '2026-12-01'),
    charge('gp', 'gonePaid', '2026-12-01'),
  ],
  payments: [pay('p1', 'paid', 1000), pay('r1', 'later', 400), pay('gp', 'gonePaid', 1000)],
}

describe('paymentGroups (P42.3)', () => {
  const groups = paymentGroups(
    [client('nofee'), client('paid'), client('paused'), client('due'), client('late'), client('later'), client('gone', true), client('gonePaid', true)],
    data,
    today
  )
  const ids = (kind: string) => groups.find((g) => g.kind === kind)!.rows.map((r) => r.clientId)

  it('puts every current client in exactly one group, in urgency order', () => {
    expect(groups.map((g) => g.kind)).toEqual(['overdue', 'waiting', 'due', 'paid', 'none'])
    // Oldest due date first; a client who left stays while they owe
    expect(ids('overdue')).toEqual(['later', 'gone', 'late'])
    expect(ids('due')).toEqual(['due'])
    expect(ids('paid')).toEqual(['paid'])
    // No fee and paused share a group, in the order given
    expect(ids('none')).toEqual(['nofee', 'paused'])
    const all = groups.flatMap((g) => g.rows.map((r) => r.clientId))
    expect(new Set(all).size).toBe(all.length)
    expect(all).not.toContain('gonePaid')
  })

  it('totals what each group owes, matching its rows', () => {
    const overdue = groups.find((g) => g.kind === 'overdue')!
    expect(overdue.rows.map((r) => r.standing.owed)).toEqual([1100, 1000, 1000])
    expect(overdue.total).toBe(3100)
    expect(groups.find((g) => g.kind === 'due')!.total).toBe(1000)
    expect(groups.find((g) => g.kind === 'paid')!.total).toBe(0)
  })

  it('lists a client once, the first time they appear', () => {
    const twice = paymentGroups([client('late'), client('late', true)], data, today)
    expect(twice.flatMap((g) => g.rows)).toEqual([expect.objectContaining({ clientId: 'late', former: false })])
  })
})

describe('oldestOpenCharge (P42.3)', () => {
  it('is the earliest due or overdue charge, with what is left on it', () => {
    expect(oldestOpenCharge('later', data, today)).toEqual({ charge: data.charges[1], left: 600, claim: null })
    expect(oldestOpenCharge('due', data, today)).toEqual({ charge: data.charges[3], left: 1000, claim: null })
  })

  it('is null when nothing is owed now', () => {
    expect(oldestOpenCharge('paid', data, today)).toBeNull()
    expect(oldestOpenCharge('nofee', data, today)).toBeNull()
  })
})

describe('claims on the Payments page (P42.5)', () => {
  const claim = (chargeId: string, clientId: string) => ({
    id: `k-${chargeId}`, chargeId, clientId, amount: 1000, paidOn: today, note: null, status: 'pending' as const,
  })

  it('a client whose only owed charge is claimed waits for confirmation', () => {
    const withClaims = { ...data, claims: [claim('l1', 'late'), claim('d1', 'due'), claim('r2', 'later')] }
    const groups = paymentGroups([client('late'), client('due'), client('later')], withClaims, today)
    const ids = (kind: string) => groups.find((g) => g.kind === kind)!.rows.map((r) => r.clientId)
    // 'later' still has an unclaimed overdue month
    expect(ids('overdue')).toEqual(['later'])
    expect(ids('waiting')).toEqual(['late', 'due'])
    expect(groups.find((g) => g.kind === 'waiting')!.total).toBe(2000)
  })

  it('the claim to answer comes first', () => {
    const withClaims = { ...data, claims: [claim('r2', 'later')] }
    expect(oldestOpenCharge('later', withClaims, today)).toEqual({ charge: data.charges[2], left: 500, claim: claim('r2', 'later') })
    // A rejected claim is nothing to answer
    const rejected = { ...data, claims: [{ ...claim('r2', 'later'), status: 'rejected' as const }] }
    expect(oldestOpenCharge('later', rejected, today)?.claim).toBeNull()
  })
})

describe('myCoachCards (P42.5)', () => {
  const coach = (coachId: string) => ({
    coachId, coachName: coachId, currency: 'ARS', paymentAlias: null, paymentHolder: null, paymentInstructions: null, graceDays: 5,
  })
  const mine = (id: string, coachId: string, dueDate: string, over: Partial<MyCharge> = {}): MyCharge => ({
    id, coachId, kind: 'monthly', month: `${dueDate.slice(0, 7)}-01`, description: null, amount: 1000, dueDate, paid: 0, claim: null, ...over,
  })

  it('one card per coach with charges, the most urgent first', () => {
    const cards = myCoachCards(
      {
        coaches: [coach('soon'), coach('late'), coach('none')],
        charges: [
          mine('s1', 'soon', '2027-01-20'),
          mine('l1', 'late', '2026-12-10', { paid: 300 }),
          mine('l2', 'late', '2026-12-30'),
          mine('l3', 'late', '2027-02-10'),
        ],
      },
      today
    )
    expect(cards.map((c) => c.coach.coachId)).toEqual(['late', 'soon'])
    expect(cards[0]).toMatchObject({ state: 'overdue', owed: 1700 })
    expect(cards[0]!.items.map((i) => i.charge.id)).toEqual(['l1', 'l2', 'l3'])
    // Nothing owed yet: the card shows what's next
    expect(cards[1]).toMatchObject({ state: 'upcoming', owed: 0 })
  })

  it('a claimed charge waits; a card with nothing open doesn\'t show', () => {
    const cards = myCoachCards(
      {
        coaches: [coach('k'), coach('done')],
        charges: [
          mine('k1', 'k', '2026-12-10', { claim: { id: 'kl', amount: 1000, paidOn: today, note: null, status: 'pending' } }),
          mine('d1', 'done', '2026-12-10', { paid: 1000 }),
        ],
      },
      today
    )
    expect(cards).toHaveLength(1)
    expect(cards[0]).toMatchObject({ state: 'waiting', owed: 1000 })
  })
})

