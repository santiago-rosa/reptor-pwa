/**
 * Client payments for coaches (Epic 42). Reptor never moves money: the coach says how to pay
 * them and what each client owes; payments are recorded by hand (P42.2).
 */

/** Currencies a coach can choose; the database accepts any 3-letter code */
export const PAYMENT_CURRENCIES = ['ARS', 'USD', 'EUR', 'UYU', 'CLP', 'MXN', 'COP', 'PEN', 'BRL'] as const
export type PaymentCurrency = (typeof PAYMENT_CURRENCIES)[number]

export const DEFAULT_CURRENCY: PaymentCurrency = 'ARS'
export const DEFAULT_DUE_DAY = 10
export const DEFAULT_GRACE_DAYS = 5
/** Every month has a 28th, so a due day never moves */
export const DUE_DAY_MAX = 28
export const GRACE_DAYS_MAX = 28
export const PAYMENT_ALIAS_MAX = 60
export const PAYMENT_HOLDER_MAX = 100
export const PAYMENT_INSTRUCTIONS_MAX = 300
/** numeric(12, 2) holds up to 9,999,999,999.99 */
export const FEE_MAX = 9_999_999_999.99

/** How a coach gets paid, and the defaults for every client's fee (one per coach) */
export interface PaymentSettings {
  currency: string
  /** Alias, CBU or CVU */
  paymentAlias: string | null
  paymentHolder: string | null
  paymentInstructions: string | null
  defaultFee: number | null
  dueDay: number
  graceDays: number
}

export type PaymentSettingsInput = PaymentSettings

/** The settings a coach starts with before saving any */
export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  currency: DEFAULT_CURRENCY,
  paymentAlias: null,
  paymentHolder: null,
  paymentInstructions: null,
  defaultFee: null,
  dueDay: DEFAULT_DUE_DAY,
  graceDays: DEFAULT_GRACE_DAYS,
}

/** What one client pays their coach each month */
export interface ClientFee {
  clientId: string
  /** Null: the coach's default fee */
  amount: number | null
  /** Null: the coach's default due day */
  dueDay: number | null
  /** The first month charged, `YYYY-MM-01` */
  startMonth: string
  paused: boolean
}

export type ClientFeeInput = ClientFee

/**
 * none: no fee, or it uses a default fee the coach hasn't set. paused: the coach paused it.
 * active: the client is charged `amount` every month, due on `dueDay`.
 */
export type FeeState =
  | { kind: 'none' }
  | { kind: 'paused'; amount: number | null; dueDay: number }
  | { kind: 'active'; amount: number; dueDay: number }

export function feeState(fee: ClientFee | null | undefined, settings: PaymentSettings | null | undefined): FeeState {
  if (!fee) return { kind: 'none' }
  const amount = fee.amount ?? settings?.defaultFee ?? null
  const dueDay = fee.dueDay ?? settings?.dueDay ?? DEFAULT_DUE_DAY
  if (fee.paused) return { kind: 'paused', amount, dueDay }
  if (amount === null) return { kind: 'none' }
  return { kind: 'active', amount, dueDay }
}

/** `YYYY-MM-01` for the month of a local `Date` */
export const monthStart = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`

// ---------------------------------------------------------------------------
// Charges and payments (P42.2)
// ---------------------------------------------------------------------------

export const PAYMENT_METHODS = ['transfer', 'cash', 'mercado_pago', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export const PAYMENT_NOTE_MAX = 500
/** An extra charge's description (P42.4) */
export const CHARGE_DESCRIPTION_MAX = 120
/** A charge counts as due from this many days before its due date */
export const DUE_SOON_DAYS = 7

/** What a client owes: one month of their fee, or (P42.4) an extra charge */
export interface ClientCharge {
  id: string
  clientId: string
  kind: 'monthly' | 'extra'
  /** Monthly: `YYYY-MM-01` */
  month: string | null
  /** Extra: what it's for */
  description: string | null
  amount: number
  /** `YYYY-MM-DD` */
  dueDate: string
}

/** Money paid against one charge */
export interface ClientPayment {
  id: string
  chargeId: string
  clientId: string
  amount: number
  /** `YYYY-MM-DD` */
  paidOn: string
  method: PaymentMethod
  note: string | null
}

export interface PaymentInput {
  amount: number
  paidOn: string
  method: PaymentMethod
  note: string | null
}

/** A one-off charge the coach adds to a current client (P42.4) */
export interface ExtraChargeInput {
  clientId: string
  description: string
  amount: number
  /** `YYYY-MM-DD` */
  dueDate: string
}

export interface RecordPaymentInput extends PaymentInput {
  chargeId: string
}

/** The client's note on an "I paid" claim (P42.5) */
export const CLAIM_NOTE_MAX = 300

/**
 * A client's "I paid" on one charge (P42.5): pending until the coach confirms it (it becomes a
 * payment and the claim goes away) or rejects it. One per charge; a new claim replaces it.
 */
export interface ClientPaymentClaim {
  id: string
  chargeId: string
  clientId: string
  amount: number
  /** `YYYY-MM-DD` */
  paidOn: string
  note: string | null
  status: 'pending' | 'rejected'
}

export interface ClaimInput {
  chargeId: string
  amount: number
  paidOn: string
  note: string | null
}

/** `YYYY-MM-DD` for a local `Date`: "today" is always the viewer's own date */
export const localDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** A `YYYY-MM-DD` date moved by whole days (calendar arithmetic, no time zones) */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const moved = new Date(Date.UTC(y, m - 1, d + days))
  return moved.toISOString().slice(0, 10)
}

/** Sums money without floating-point dust (amounts have at most 2 decimals) */
export const sumMoney = (values: number[]) => Math.round(values.reduce((total, v) => total + v * 100, 0)) / 100

/**
 * paid: fully paid. waiting: the client says they paid and the coach hasn't confirmed (P42.5).
 * upcoming: more than 7 days before the due date. due: from 7 days before the due date to the end
 * of the grace days. overdue: after that. `paid` and `left` show partial payments.
 */
export type ChargeState = 'paid' | 'waiting' | 'upcoming' | 'due' | 'overdue'

export interface ChargeStanding {
  state: ChargeState
  paid: number
  left: number
  /** Something paid, not all of it */
  partly: boolean
}

export function chargeStanding(
  charge: ClientCharge,
  payments: ClientPayment[],
  today: string,
  graceDays: number,
  claims: ClientPaymentClaim[] = []
): ChargeStanding {
  const paid = sumMoney(payments.filter((p) => p.chargeId === charge.id).map((p) => p.amount))
  const left = Math.max(0, sumMoney([charge.amount, -paid]))
  const partly = paid > 0 && left > 0
  if (left === 0) return { state: 'paid', paid, left, partly }
  if (claims.some((k) => k.chargeId === charge.id && k.status === 'pending')) return { state: 'waiting', paid, left, partly }
  if (today < addDays(charge.dueDate, -DUE_SOON_DAYS)) return { state: 'upcoming', paid, left, partly }
  if (today <= addDays(charge.dueDate, graceDays)) return { state: 'due', paid, left, partly }
  return { state: 'overdue', paid, left, partly }
}

/**
 * One client, for the roster and the Payments page: their most urgent open charge decides.
 * overdue / waiting / due: what's owed now (`owed`, over overdue, waiting and due charges);
 * waiting means the client says they paid and nothing else is overdue. paid: nothing owed now.
 * none / paused: no fee (or a paused one) and nothing owed.
 */
export type ClientStandingKind = 'overdue' | 'waiting' | 'due' | 'paid' | 'paused' | 'none'

export interface ClientStanding {
  kind: ClientStandingKind
  owed: number
  /** The earliest due date among what's owed now; null when nothing is */
  oldestDue: string | null
}

export function clientStanding(
  fee: FeeState,
  charges: ClientCharge[],
  payments: ClientPayment[],
  today: string,
  graceDays: number,
  claims: ClientPaymentClaim[] = []
): ClientStanding {
  const open = charges
    .map((c) => ({ charge: c, standing: chargeStanding(c, payments, today, graceDays, claims) }))
    .filter(({ standing }) => standing.state === 'overdue' || standing.state === 'waiting' || standing.state === 'due')
  const owed = sumMoney(open.map(({ standing }) => standing.left))
  const oldestDue = open.length ? open.map(({ charge }) => charge.dueDate).sort()[0]! : null
  if (open.some(({ standing }) => standing.state === 'overdue')) return { kind: 'overdue', owed, oldestDue }
  if (open.some(({ standing }) => standing.state === 'waiting')) return { kind: 'waiting', owed, oldestDue }
  if (open.length) return { kind: 'due', owed, oldestDue }
  if (fee.kind === 'none') return { kind: charges.length ? 'paid' : 'none', owed: 0, oldestDue: null }
  if (fee.kind === 'paused') return { kind: 'paused', owed: 0, oldestDue: null }
  return { kind: 'paid', owed: 0, oldestDue: null }
}

/** Charges newest first: by due date, then month */
export const newestChargesFirst = (charges: ClientCharge[]): ClientCharge[] =>
  [...charges].sort((a, b) => (a.dueDate === b.dueDate ? (b.month ?? '').localeCompare(a.month ?? '') : b.dueDate.localeCompare(a.dueDate)))

// ---------------------------------------------------------------------------
// The client's side (P42.5)
// ---------------------------------------------------------------------------

/** How a coach wants to be paid, as their client sees it */
export interface CoachPaymentDetails {
  coachId: string
  coachName: string | null
  currency: string
  paymentAlias: string | null
  paymentHolder: string | null
  paymentInstructions: string | null
  graceDays: number
}

/** One of the client's open or upcoming charges: what's paid, and their claim */
export interface MyCharge {
  id: string
  coachId: string
  kind: 'monthly' | 'extra'
  month: string | null
  description: string | null
  amount: number
  dueDate: string
  /** Confirmed payments so far */
  paid: number
  claim: Omit<ClientPaymentClaim, 'chargeId' | 'clientId'> | null
}

export interface MyCharges {
  charges: MyCharge[]
  coaches: CoachPaymentDetails[]
}

/** A client's charge, with the same rules the coach sees */
export function myChargeStanding(charge: MyCharge, today: string, graceDays: number): ChargeStanding {
  const asCharge: ClientCharge = { ...charge, clientId: '' }
  const paid: ClientPayment[] = charge.paid > 0
    ? [{ id: '', chargeId: charge.id, clientId: '', amount: charge.paid, paidOn: today, method: 'transfer', note: null }]
    : []
  const claims: ClientPaymentClaim[] = charge.claim ? [{ ...charge.claim, chargeId: charge.id, clientId: '' }] : []
  return chargeStanding(asCharge, paid, today, graceDays, claims)
}

