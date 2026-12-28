import {
  DEFAULT_GRACE_DAYS,
  clientStanding,
  feeState,
  type ClientCharge,
  type ClientFee,
  type ClientPayment,
  type ClientStanding,
  type PaymentSettings,
} from '@/domain/entities/ClientPayments'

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
