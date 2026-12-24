/** `coach_payment_settings` (P42.1) */
export interface CoachPaymentSettingsRow {
  trainer_id: string
  currency: string
  payment_alias: string | null
  payment_holder: string | null
  payment_instructions: string | null
  /** numeric: PostgREST sends a number */
  default_fee: number | string | null
  due_day: number
  grace_days: number
}

/** `client_fees` (P42.1) */
export interface ClientFeeRow {
  trainer_id: string
  client_id: string
  amount: number | string | null
  due_day: number | null
  start_month: string
  paused: boolean
}
