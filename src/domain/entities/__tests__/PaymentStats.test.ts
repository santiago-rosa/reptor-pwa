import { describe, it, expect } from 'vitest'
import { DEFAULT_PAYMENT_SETTINGS, type ClientCharge, type ClientFee, type ClientPayment } from '../ClientPayments'
import { onTimeRate, paymentStats, statsMonths, type PaymentStatsInput } from '../PaymentStats'

const today = '2026-12-28'
const fee = (clientId: string, over: Partial<ClientFee> = {}): ClientFee => ({
  clientId, amount: null, dueDay: null, startMonth: '2026-10-01', paused: false, ...over,
})
let n = 0
const monthly = (clientId: string, month: string, amount = 1000): ClientCharge => ({
  id: `${clientId}-${month}`, clientId, kind: 'monthly', month: `${month}-01`, description: null, amount, dueDate: `${month}-10`,
})
const pay = (chargeId: string, amount: number, paidOn: string): ClientPayment => ({
  id: `p${n++}`, chargeId, clientId: chargeId.split('-')[0]!, amount, paidOn, method: 'transfer', note: null,
})

/*
 * Hand-checked. Grace 5 days: due on the 10th, late from the 16th.
 *  ana    current, 1000/month since October. Oct on time; Nov in two parts, the second late; Dec 400 of 1000 (overdue, 600 left).
 *  beto   current, own fee 1500 since December. Dec on time, plus a 300 extra due Dec 30 (due, unpaid).
 *  caro   left. Oct and Nov paid on time; the fee row is still there.
 *  dani   current, fee paused. Oct paid on time.
 *  eva    current, fee starts in January.
 */
const fixture: PaymentStatsInput = {
  settings: { ...DEFAULT_PAYMENT_SETTINGS, defaultFee: 1000, graceDays: 5 },
  fees: {
    ana: fee('ana'),
    beto: fee('beto', { amount: 1500, startMonth: '2026-12-01' }),
    caro: fee('caro'),
    dani: fee('dani', { paused: true }),
    eva: fee('eva', { startMonth: '2027-01-01' }),
  },
  charges: [
    monthly('ana', '2026-10'), monthly('ana', '2026-11'), monthly('ana', '2026-12'),
    monthly('beto', '2026-12', 1500),
    { id: 'beto-x', clientId: 'beto', kind: 'extra', month: null, description: 'Shirt', amount: 300, dueDate: '2026-12-30' },
    monthly('caro', '2026-10'), monthly('caro', '2026-11'),
    monthly('dani', '2026-10'),
  ],
  payments: [
    pay('ana-2026-10', 1000, '2026-10-09'),
    pay('ana-2026-11', 500, '2026-11-10'), pay('ana-2026-11', 500, '2026-12-02'),
    pay('ana-2026-12', 400, '2026-12-10'),
    pay('beto-2026-12', 1500, '2026-12-15'),
    pay('caro-2026-10', 1000, '2026-10-10'), pay('caro-2026-11', 1000, '2026-11-12'),
    pay('dani-2026-10', 1000, '2026-10-01'),
  ],
  currentClientIds: new Set(['ana', 'beto', 'dani', 'eva']),
}

describe('paymentStats (P42.6)', () => {
  const stats = paymentStats(fixture, today)

  it('this month: collected by payment date, due by due date', () => {
    expect(stats.collected).toBe(500 + 400 + 1500)
    expect(stats.dueThisMonth).toBe(1000 + 1500 + 300)
  })

  it('counts what overdue clients owe', () => {
    expect(stats.overdueOwed).toBe(600)
    expect(stats.overdueClients).toBe(1)
  })

  it('expects only the active fees of current clients that have started', () => {
    expect(stats.expectedMonthly).toBe(1000 + 1500)
    expect(stats.payingClients).toBe(2)
    expect(stats.averageFee).toBe(1250)
  })

  it('income, new and lost clients per month; a paused fee is not lost', () => {
    expect(stats.months.map((m) => [m.month, m.income, m.newClients, m.lostClients])).toEqual([
      ['2026-07-01', 0, 0, 0],
      ['2026-08-01', 0, 0, 0],
      ['2026-09-01', 0, 0, 0],
      ['2026-10-01', 3000, 3, 0],
      ['2026-11-01', 1500, 0, 0],
      ['2026-12-01', 2400, 1, 1],
    ])
  })

  it('on-time rate: ana Nov was completed late and Dec is overdue; the extra is not settled yet', () => {
    // On time: ana Oct, beto Dec, caro Oct and Nov, dani Oct
    expect(stats.onTimeRate).toBeCloseTo(5 / 7)
  })

  it('someone who left and came back is neither lost nor new again', () => {
    const back = paymentStats(
      { ...fixture, currentClientIds: new Set([...fixture.currentClientIds, 'caro']), charges: [...fixture.charges, monthly('caro', '2026-12')] },
      today
    )
    expect(back.months.map((m) => m.lostClients)).toEqual([0, 0, 0, 0, 0, 0])
    expect(back.months.at(-1)!.newClients).toBe(1) // beto
  })

  it('leaves out a charge waiting for confirmation', () => {
    const claims = [{ id: 'k', chargeId: 'ana-2026-12', clientId: 'ana', amount: 600, paidOn: '2026-12-20', note: null, status: 'pending' as const }]
    expect(onTimeRate({ ...fixture, claims }, '2026-07-01', today)).toBeCloseTo(5 / 6)
  })

  it('has nothing to average with no clients', () => {
    const empty = paymentStats({ settings: null, fees: {}, charges: [], payments: [], currentClientIds: new Set() }, today)
    expect(empty).toMatchObject({ collected: 0, dueThisMonth: 0, expectedMonthly: 0, averageFee: null, onTimeRate: null })
    expect(empty.months).toHaveLength(6)
  })
})

describe('statsMonths', () => {
  it('shows 6 to 12 months, across the year', () => {
    expect(statsMonths(null, '2027-02-03')).toEqual(['2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01'])
    expect(statsMonths('2026-06-01', '2027-02-03')).toHaveLength(9)
    expect(statsMonths('2024-01-01', '2027-02-03')).toHaveLength(12)
    // Only a future charge
    expect(statsMonths('2027-03-01', '2027-02-03')).toHaveLength(6)
  })
})
