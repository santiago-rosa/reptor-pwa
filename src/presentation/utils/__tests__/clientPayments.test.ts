import { describe, it, expect } from 'vitest'
import { DEFAULT_PAYMENT_SETTINGS, type ClientCharge, type ClientFee, type ClientPayment } from '@/domain/entities/ClientPayments'
import { oldestOpenCharge, paymentGroups, type PaymentData } from '../clientPayments'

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
    expect(groups.map((g) => g.kind)).toEqual(['overdue', 'due', 'paid', 'none'])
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
    expect(oldestOpenCharge('later', data, today)).toEqual({ charge: data.charges[1], left: 600 })
    expect(oldestOpenCharge('due', data, today)).toEqual({ charge: data.charges[3], left: 1000 })
  })

  it('is null when nothing is owed now', () => {
    expect(oldestOpenCharge('paid', data, today)).toBeNull()
    expect(oldestOpenCharge('nofee', data, today)).toBeNull()
  })
})
