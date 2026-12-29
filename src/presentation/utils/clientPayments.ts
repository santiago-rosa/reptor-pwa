import {
  DEFAULT_GRACE_DAYS,
  chargeStanding,
  clientStanding,
  feeState,
  myChargeStanding,
  sumMoney,
  type ClientCharge,
  type ClientFee,
  type ClientPayment,
  type ClientPaymentClaim,
  type ChargeStanding,
  type ChargeState,
  type ClientStanding,
  type CoachPaymentDetails,
  type MyCharge,
  type MyCharges,
  type PaymentSettings,
} from '@/domain/entities/ClientPayments'
import { formatDate } from '../i18n/format'

/** What `standingFor` needs: the coach's payments, as the payment store holds them */
export interface PaymentData {
  settings: PaymentSettings | null
  fees: Record<string, ClientFee>
  charges: ClientCharge[]
  payments: ClientPayment[]
  /** Clients' "I paid" claims (P42.5); none before they load */
  claims?: ClientPaymentClaim[]
}

/** One client's standing (P42.2), from plain data so the roster and the Payments page share it */
export function standingFor(clientId: string, data: PaymentData, today: string): ClientStanding {
  return clientStanding(
    feeState(data.fees[clientId], data.settings),
    data.charges.filter((c) => c.clientId === clientId),
    data.payments.filter((p) => p.clientId === clientId),
    today,
    data.settings?.graceDays ?? DEFAULT_GRACE_DAYS,
    (data.claims ?? []).filter((k) => k.clientId === clientId)
  )
}

/** A `YYYY-MM-DD` day as a local `Date` (`new Date('2026-12-01')` would be UTC, a day early in Argentina) */
export const parseDay = (date: string): Date => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

/** The Payments page groups (P42.3), most urgent first; "Waiting for confirmation" since P42.5 */
export const PAYMENT_GROUPS = ['overdue', 'waiting', 'due', 'paid', 'none'] as const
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
 * waiting are sorted the same way; the rest keep the order they came in (pass them sorted by name).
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
    if (kind === 'overdue' || kind === 'waiting' || kind === 'due') inGroup.sort(urgency)
    return { kind, rows: inGroup, total: sumMoney(inGroup.map((r) => r.standing.owed)) }
  })
}

/**
 * The client's oldest charge that's owed now (due, overdue or waiting for confirmation), with
 * what's left on it and its pending claim: what "Record payment" pays, or the claim to answer.
 */
export function oldestOpenCharge(
  clientId: string,
  data: PaymentData,
  today: string
): { charge: ClientCharge; left: number; claim: ClientPaymentClaim | null } | null {
  const graceDays = data.settings?.graceDays ?? DEFAULT_GRACE_DAYS
  const claims = data.claims ?? []
  const open = data.charges
    .filter((c) => c.clientId === clientId)
    .map((charge) => ({ charge, standing: chargeStanding(charge, data.payments, today, graceDays, claims) }))
    .filter(({ standing }) => standing.state === 'overdue' || standing.state === 'due' || standing.state === 'waiting')
    // A claim to answer comes first, then the oldest due date
    .sort((a, b) => Number(b.standing.state === 'waiting') - Number(a.standing.state === 'waiting') || a.charge.dueDate.localeCompare(b.charge.dueDate))
  const first = open[0]
  if (!first) return null
  const claim = first.standing.state === 'waiting' ? claims.find((k) => k.chargeId === first.charge.id && k.status === 'pending') ?? null : null
  return { charge: first.charge, left: first.standing.left, claim }
}

/** A day as "Dec 10, 2026" */
export const dayLabel = (date: string, language: 'en' | 'es') => formatDate(parseDay(date), language, { day: 'numeric', month: 'short', year: 'numeric' })

/** A charge's title: its month ("December 2026") or, for an extra charge, its description */
export const chargeTitle = (charge: Pick<ClientCharge, 'month' | 'description'>, language: 'en' | 'es') =>
  charge.month ? formatDate(parseDay(charge.month), language, { month: 'long', year: 'numeric' }) : (charge.description ?? '')

/** One coach's card on the client's home (P42.5) */
export interface MyCoachCard {
  coach: CoachPaymentDetails
  /** Oldest due first */
  items: { charge: MyCharge; standing: ChargeStanding }[]
  /** Owed now: overdue, due and waiting for confirmation */
  owed: number
  /** The most urgent state among the charges */
  state: ChargeStanding['state']
}

const URGENCY: ChargeStanding['state'][] = ['overdue', 'due', 'waiting', 'upcoming', 'paid']

/** The client's charges as one card per coach, most urgent card first */
export function myCoachCards(data: MyCharges, today: string): MyCoachCard[] {
  return data.coaches
    .map((coach) => {
      const items = data.charges
        .filter((c) => c.coachId === coach.coachId)
        .map((charge) => ({ charge, standing: myChargeStanding(charge, today, coach.graceDays) }))
        .filter(({ standing }) => standing.state !== 'paid')
        .sort((a, b) => a.charge.dueDate.localeCompare(b.charge.dueDate))
      const owed = sumMoney(items.filter(({ standing }) => standing.state !== 'upcoming').map(({ standing }) => standing.left))
      const state = URGENCY.find((u) => items.some(({ standing }) => standing.state === u)) ?? 'paid'
      return { coach, items, owed, state }
    })
    .filter((card) => card.items.length > 0)
    .sort((a, b) => URGENCY.indexOf(a.state) - URGENCY.indexOf(b.state))
}

/** A charge state's badge colors */
export const CHARGE_TONE: Record<ChargeState, string> = {
  overdue: 'bg-red-500/15 text-red-300',
  waiting: 'bg-blue-500/15 text-blue-300',
  due: 'bg-amber-500/15 text-warning',
  paid: 'bg-emerald-500/15 text-emerald-300',
  upcoming: 'bg-raised text-tertiary',
}
