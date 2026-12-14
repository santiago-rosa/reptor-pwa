/**
 * A coach's payment record (P33.4), set by hand by the admin after a transfer or Mercado Pago
 * payment. Nothing is enforced on expiry yet.
 */
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled'

export const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = ['trial', 'active', 'past_due', 'cancelled']
export const PAYMENT_PLAN_MAX = 60
export const PAYMENT_NOTE_MAX = 500

export interface CoachSubscription {
  coachId: string
  plan: string | null
  status: SubscriptionStatus
  /** A calendar date, `YYYY-MM-DD`; null when not set */
  paidUntil: string | null
  /** The admin's own note; coaches never see it */
  note: string | null
  updatedAt: string
}

export interface SetCoachSubscriptionInput {
  coachId: string
  plan: string | null
  status: SubscriptionStatus
  paidUntil: string | null
  note: string | null
}

/**
 * none: no record yet (unpaid). expired: past due, cancelled, or the paid-until date has passed.
 * `today` is a `YYYY-MM-DD` date, so the caller decides the time zone.
 */
export type PaymentStanding = 'none' | 'ok' | 'expired'

export function paymentStanding(sub: CoachSubscription | null | undefined, today: string): PaymentStanding {
  if (!sub) return 'none'
  if (sub.status === 'past_due' || sub.status === 'cancelled') return 'expired'
  if (sub.paidUntil && sub.paidUntil < today) return 'expired'
  return 'ok'
}
