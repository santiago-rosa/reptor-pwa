import {
  DEFAULT_GRACE_DAYS,
  addDays,
  chargeStanding,
  clientStanding,
  feeState,
  sumMoney,
  type ClientCharge,
  type ClientFee,
  type ClientPayment,
  type ClientPaymentClaim,
  type PaymentSettings,
} from './ClientPayments'

/**
 * Income and statistics over client payments (P42.6). Pure functions over plain charges and
 * payments, so a gym version can reuse them. Months are `YYYY-MM-01`, days `YYYY-MM-DD`.
 */
export interface PaymentStatsInput {
  settings: PaymentSettings | null
  fees: Record<string, ClientFee>
  charges: readonly ClientCharge[]
  payments: readonly ClientPayment[]
  claims?: readonly ClientPaymentClaim[]
  /** Clients linked now: fees outlive the link, so a client who left must not count as income */
  currentClientIds: ReadonlySet<string>
}

export interface PaymentMonth {
  month: string
  /** Paid during the month, whatever month it was for */
  income: number
  newClients: number
  lostClients: number
}

export interface PaymentStats {
  /** Paid during this month */
  collected: number
  /** Charges with a due date this month, paid or not */
  dueThisMonth: number
  /** Everything overdue clients owe now, the same as the Overdue group's total */
  overdueOwed: number
  overdueClients: number
  /** One month of every active fee that has started */
  expectedMonthly: number
  payingClients: number
  /** Null with no paying clients */
  averageFee: number | null
  /** Oldest first, ending this month: 6 to 12 months, as far back as there's data */
  months: PaymentMonth[]
  /** Share (0 to 1) of charges due in those months that were fully paid within the grace days; null when none is settled */
  onTimeRate: number | null
}

export const STATS_MONTHS_MIN = 6
export const STATS_MONTHS_MAX = 12

/** The month a day belongs to */
export const monthOf = (day: string): string => `${day.slice(0, 7)}-01`

/** A month moved by whole months */
export function addMonths(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(y, m - 1 + count, 1)).toISOString().slice(0, 10)
}

/** This month and the ones before it, oldest first: back to `firstData`, but 6 to 12 of them */
export function statsMonths(firstData: string | null, today: string): string[] {
  const current = monthOf(today)
  const months = [current]
  while (months.length < STATS_MONTHS_MAX && (months.length < STATS_MONTHS_MIN || (firstData !== null && months[0]! > firstData))) {
    months.unshift(addMonths(months[0]!, -1))
  }
  return months
}

export const incomeIn = (month: string, payments: readonly ClientPayment[]): number =>
  sumMoney(payments.filter((p) => monthOf(p.paidOn) === month).map((p) => p.amount))

export const dueIn = (month: string, charges: readonly ClientCharge[]): number =>
  sumMoney(charges.filter((c) => monthOf(c.dueDate) === month).map((c) => c.amount))

export function overdueTotals(input: PaymentStatsInput, today: string): { owed: number; clients: number } {
  const graceDays = input.settings?.graceDays ?? DEFAULT_GRACE_DAYS
  const owed: number[] = []
  for (const clientId of new Set(input.charges.map((c) => c.clientId))) {
    const standing = clientStanding(
      feeState(input.fees[clientId], input.settings),
      input.charges.filter((c) => c.clientId === clientId),
      input.payments.filter((p) => p.clientId === clientId),
      today,
      graceDays,
      (input.claims ?? []).filter((k) => k.clientId === clientId)
    )
    if (standing.kind === 'overdue') owed.push(standing.owed)
  }
  return { owed: sumMoney(owed), clients: owed.length }
}

/** The active fees of current clients that have started by this month */
export function activeFees(input: PaymentStatsInput, today: string): number[] {
  return Object.values(input.fees).flatMap((fee) => {
    if (!input.currentClientIds.has(fee.clientId) || fee.startMonth > monthOf(today)) return []
    const state = feeState(fee, input.settings)
    return state.kind === 'active' ? [state.amount] : []
  })
}

/**
 * When each client started and stopped: new in the month of their first monthly charge, lost in the
 * month after their last one. A current client who still has a fee isn't lost, even while it's
 * paused, and someone who comes back isn't new again. Extra charges don't make a paying client.
 */
export function clientTurnover(input: PaymentStatsInput): { started: string[]; lost: string[] } {
  const span = new Map<string, { first: string; last: string }>()
  for (const { clientId, month } of input.charges) {
    if (!month) continue
    const seen = span.get(clientId)
    if (!seen) span.set(clientId, { first: month, last: month })
    else {
      if (month < seen.first) seen.first = month
      if (month > seen.last) seen.last = month
    }
  }
  const stillPays = (clientId: string) =>
    input.currentClientIds.has(clientId) && feeState(input.fees[clientId], input.settings).kind !== 'none'
  return {
    started: [...span.values()].map((s) => s.first),
    lost: [...span].filter(([clientId]) => !stillPays(clientId)).map(([, s]) => addMonths(s.last, 1)),
  }
}

/**
 * Of the charges due since `from` that are settled (fully paid, or past their grace days), the
 * share fully paid within the grace days. One waiting for the coach's confirmation isn't settled.
 */
export function onTimeRate(input: PaymentStatsInput, from: string, today: string): number | null {
  const graceDays = input.settings?.graceDays ?? DEFAULT_GRACE_DAYS
  let settled = 0
  let onTime = 0
  for (const charge of input.charges) {
    if (charge.dueDate < from) continue
    const payments = input.payments.filter((p) => p.chargeId === charge.id)
    const { state } = chargeStanding(charge, payments, today, graceDays, [...(input.claims ?? [])])
    if (state !== 'paid' && state !== 'overdue') continue
    settled++
    // Payments never exceed the charge, so the last one is the one that completed it
    const limit = addDays(charge.dueDate, graceDays)
    if (state === 'paid' && payments.every((p) => p.paidOn <= limit)) onTime++
  }
  return settled === 0 ? null : onTime / settled
}

export function paymentStats(input: PaymentStatsInput, today: string): PaymentStats {
  const month = monthOf(today)
  const dataMonths = [...input.payments.map((p) => monthOf(p.paidOn)), ...input.charges.map((c) => c.month ?? monthOf(c.dueDate))]
  const firstData = dataMonths.reduce<string | null>((min, m) => (min === null || m < min ? m : min), null)
  const months = statsMonths(firstData, today)
  const turnover = clientTurnover(input)
  const overdue = overdueTotals(input, today)
  const fees = activeFees(input, today)
  const expectedMonthly = sumMoney(fees)
  return {
    collected: incomeIn(month, input.payments),
    dueThisMonth: dueIn(month, input.charges),
    overdueOwed: overdue.owed,
    overdueClients: overdue.clients,
    expectedMonthly,
    payingClients: fees.length,
    averageFee: fees.length ? Math.round((expectedMonthly / fees.length) * 100) / 100 : null,
    months: months.map((m) => ({
      month: m,
      income: incomeIn(m, input.payments),
      newClients: turnover.started.filter((s) => s === m).length,
      lostClients: turnover.lost.filter((l) => l === m).length,
    })),
    onTimeRate: onTimeRate(input, months[0]!, today),
  }
}
