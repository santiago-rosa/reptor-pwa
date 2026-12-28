import {
  DEFAULT_GRACE_DAYS,
  chargeStanding,
  clientStanding,
  feeState,
  sumMoney,
  type ClientCharge,
  type ClientFee,
  type ClientPayment,
  type ClientStanding,
  type PaymentSettings,
} from '@/domain/entities/ClientPayments'
import { formatDate } from '../i18n/format'

/** What `standingFor` needs: the coach's payments, as the payment store holds them */
export interface PaymentData {
  settings: PaymentSettings | null
  fees: Record<string, ClientFee>
  charges: ClientCharge[]
  payments: ClientPayment[]
}

/** One client's standing (P42.2), from plain data so the roster and the Payments page share it */
export function standingFor(clientId: string, data: PaymentData, today: string): ClientStanding {
  return clientStanding(
    feeState(data.fees[clientId], data.settings),
    data.charges.filter((c) => c.clientId === clientId),
    data.payments.filter((p) => p.clientId === clientId),
    today,
    data.settings?.graceDays ?? DEFAULT_GRACE_DAYS
  )
}

/** A `YYYY-MM-DD` day as a local `Date` (`new Date('2026-12-01')` would be UTC, a day early in Argentina) */
export const parseDay = (date: string): Date => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

/** The Payments page groups (P42.3), most urgent first. "Waiting for confirmation" arrives with P42.5. */
export const PAYMENT_GROUPS = ['overdue', 'due', 'paid', 'none'] as const
export type PaymentGroupKind = (typeof PAYMENT_GROUPS)[number]

export interface PaymentGroupClient {
  clientId: string
  name: string
  /** Has left: listed only while they still owe */
  former: boolean
}

export interface PaymentRow extends PaymentGroupClient {
  standing: ClientStanding
}

export interface PaymentGroup {
  kind: PaymentGroupKind
  rows: PaymentRow[]
  /** What the group owes now (0 for paid and no fee) */
  total: number
}

const groupOf = (standing: ClientStanding): PaymentGroupKind => (standing.kind === 'paused' ? 'none' : standing.kind)

/**
 * Puts each client in exactly one group. Current clients always appear; a client who left only
 * while they owe. Overdue and due are sorted by urgency (oldest due date, then most owed); the
 * rest keep the order they came in (pass them sorted by name).
 */
export function paymentGroups(clients: PaymentGroupClient[], data: PaymentData, today: string): PaymentGroup[] {
  const seen = new Set<string>()
  const rows: PaymentRow[] = []
  for (const client of clients) {
    if (seen.has(client.clientId)) continue
    const standing = standingFor(client.clientId, data, today)
    if (client.former && standing.owed === 0) continue
    seen.add(client.clientId)
    rows.push({ ...client, standing })
  }
  const urgency = (a: PaymentRow, b: PaymentRow) =>
    (a.standing.oldestDue ?? '').localeCompare(b.standing.oldestDue ?? '') || b.standing.owed - a.standing.owed
  return PAYMENT_GROUPS.map((kind) => {
    const inGroup = rows.filter((r) => groupOf(r.standing) === kind)
    if (kind === 'overdue' || kind === 'due') inGroup.sort(urgency)
    return { kind, rows: inGroup, total: sumMoney(inGroup.map((r) => r.standing.owed)) }
  })
}

/** The client's oldest charge that's due or overdue, with what's left on it: what "Record payment" pays */
export function oldestOpenCharge(clientId: string, data: PaymentData, today: string): { charge: ClientCharge; left: number } | null {
  const graceDays = data.settings?.graceDays ?? DEFAULT_GRACE_DAYS
  const open = data.charges
    .filter((c) => c.clientId === clientId)
    .map((charge) => ({ charge, standing: chargeStanding(charge, data.payments, today, graceDays) }))
    .filter(({ standing }) => standing.state === 'overdue' || standing.state === 'due')
    .sort((a, b) => a.charge.dueDate.localeCompare(b.charge.dueDate))
  const first = open[0]
  return first ? { charge: first.charge, left: first.standing.left } : null
}

/** A day as "Dec 10, 2026" */
export const dayLabel = (date: string, language: 'en' | 'es') => formatDate(parseDay(date), language, { day: 'numeric', month: 'short', year: 'numeric' })

/** A charge's title: its month ("December 2026") or, for an extra charge, its description */
export const chargeTitle = (charge: ClientCharge, language: 'en' | 'es') =>
  charge.month ? formatDate(parseDay(charge.month), language, { month: 'long', year: 'numeric' }) : (charge.description ?? '')
