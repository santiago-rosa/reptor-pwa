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
