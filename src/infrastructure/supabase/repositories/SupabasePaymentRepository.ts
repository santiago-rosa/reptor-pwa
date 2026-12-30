import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  ClaimInput,
  ClientCharge,
  ClientPaymentClaim,
  CoachPaymentDetails,
  MyCharge,
  MyCharges,
  ClientFee,
  ClientFeeInput,
  ClientPayment,
  ExtraChargeInput,
  PaymentInput,
  PaymentMethod,
  PaymentSettings,
  PaymentSettingsInput,
  RecordPaymentInput,
} from '@/domain/entities/ClientPayments'
import { AppError } from '@/domain/errors'
import type { IPaymentRepository } from '@/domain/repositories/IPaymentRepository'
import type {
  ClientChargeRow,
  ClientFeeRow,
  ClientPaymentClaimRow,
  ClientPaymentRow,
  CoachPaymentSettingsRow,
  MyOpenChargeRow,
} from '../types/PaymentRow'
import { getCurrentUserId } from '../currentUser'

const SETTINGS_COLUMNS = 'trainer_id, currency, payment_alias, payment_holder, payment_instructions, default_fee, due_day, grace_days'
const FEE_COLUMNS = 'trainer_id, client_id, amount, due_day, start_month, paused'
const CHARGE_COLUMNS = 'id, client_id, kind, month, description, amount, due_date'
const PAYMENT_COLUMNS = 'id, charge_id, client_id, amount, paid_on, method, note'
const CLAIM_COLUMNS = 'id, charge_id, client_id, amount, paid_on, note, status'

const money = (value: number | string | null): number | null => (value === null ? null : Number(value))

export const toPaymentSettings = (row: CoachPaymentSettingsRow): PaymentSettings => ({
  currency: row.currency,
  paymentAlias: row.payment_alias,
  paymentHolder: row.payment_holder,
  paymentInstructions: row.payment_instructions,
  defaultFee: money(row.default_fee),
  dueDay: row.due_day,
  graceDays: row.grace_days,
})

export const toClientFee = (row: ClientFeeRow): ClientFee => ({
  clientId: row.client_id,
  amount: money(row.amount),
  dueDay: row.due_day,
  startMonth: row.start_month,
  paused: row.paused,
})

export const toClientCharge = (row: ClientChargeRow): ClientCharge => ({
  id: row.id,
  clientId: row.client_id,
  kind: row.kind === 'extra' ? 'extra' : 'monthly',
  month: row.month,
  description: row.description,
  amount: Number(row.amount),
  dueDate: row.due_date,
})

export const toClientPayment = (row: ClientPaymentRow): ClientPayment => ({
  id: row.id,
  chargeId: row.charge_id,
  clientId: row.client_id,
  amount: Number(row.amount),
  paidOn: row.paid_on,
  method: row.method as PaymentMethod,
  note: row.note,
})

/** The database's refusals a user can cause, in words they can read */
export const toClientPaymentClaim = (row: ClientPaymentClaimRow): ClientPaymentClaim => ({
  id: row.id,
  chargeId: row.charge_id,
  clientId: row.client_id,
  amount: Number(row.amount),
  paidOn: row.paid_on,
  note: row.note,
  status: row.status === 'rejected' ? 'rejected' : 'pending',
})

/** `my_open_charges` rows: one per charge, the coach's details repeated on each */
export const toMyCharges = (rows: MyOpenChargeRow[]): MyCharges => {
  const coaches = new Map<string, CoachPaymentDetails>()
  const charges: MyCharge[] = rows.map((row) => {
    if (!coaches.has(row.trainer_id)) {
      coaches.set(row.trainer_id, {
        coachId: row.trainer_id,
        coachName: row.coach_name,
        currency: row.currency,
        paymentAlias: row.payment_alias,
        paymentHolder: row.payment_holder,
        paymentInstructions: row.payment_instructions,
        graceDays: row.grace_days,
      })
    }
    return {
      id: row.charge_id,
      coachId: row.trainer_id,
      kind: row.kind === 'extra' ? 'extra' : 'monthly',
      month: row.month,
      description: row.description,
      amount: Number(row.amount),
      dueDate: row.due_date,
      paid: Number(row.paid),
      claim: row.claim_id
        ? {
            id: row.claim_id,
            amount: Number(row.claim_amount),
            paidOn: row.claim_paid_on ?? '',
            note: row.claim_note,
            status: row.claim_status === 'rejected' ? 'rejected' : 'pending',
          }
        : null,
    }
  })
  return { charges, coaches: [...coaches.values()] }
}

const paymentError = (error: { message: string; code?: string }, fallback: string): Error => {
  if (error.message.includes('exceeds what is left')) return new AppError('paymentTooLarge', error.message)
  return new Error(`${fallback}: ${error.message}`)
}

/**
 * Client payments (Epic 42): the signed-in coach's own, and (P42.5) the signed-in client's charges
 * and claims. `trainer_id` is never sent: the database fills it with the caller and RLS refuses
 * anything else. Clients reach their charges only through `my_open_charges`.
 */
/** The API returns at most this many rows per request (`max_rows`), and says nothing about the rest */
const PAGE_SIZE = 1000

/** Every row, page by page: a missing payment would make the coach's figures wrong (P42.6) */
async function allRows<Row>(
  failure: string,
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw new Error(`${failure}: ${error.message}`)
    const got = (data ?? []) as Row[]
    rows.push(...got)
    if (got.length < PAGE_SIZE) return rows
  }
}

export class SupabasePaymentRepository implements IPaymentRepository {
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient) {
    this.client = client
  }

  async getSettings(): Promise<PaymentSettings | null> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client
      .from('coach_payment_settings')
      .select(SETTINGS_COLUMNS)
      .eq('trainer_id', userId)
      .maybeSingle()
    if (error) throw new Error(`Failed to load payment settings: ${error.message}`)
    return data ? toPaymentSettings(data as CoachPaymentSettingsRow) : null
  }

  async saveSettings(input: PaymentSettingsInput): Promise<PaymentSettings> {
    const { data, error } = await this.client
      .from('coach_payment_settings')
      .upsert(
        {
          currency: input.currency,
          payment_alias: input.paymentAlias,
          payment_holder: input.paymentHolder,
          payment_instructions: input.paymentInstructions,
          default_fee: input.defaultFee,
          due_day: input.dueDay,
          grace_days: input.graceDays,
        },
        { onConflict: 'trainer_id' }
      )
      .select(SETTINGS_COLUMNS)
      .single()
    if (error) throw new Error(`Failed to save payment settings: ${error.message}`)
    return toPaymentSettings(data as CoachPaymentSettingsRow)
  }

  async listFees(): Promise<ClientFee[]> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client.from('client_fees').select(FEE_COLUMNS).eq('trainer_id', userId)
    if (error) throw new Error(`Failed to load client fees: ${error.message}`)
    return ((data ?? []) as ClientFeeRow[]).map(toClientFee)
  }

  async setFee(input: ClientFeeInput): Promise<ClientFee> {
    const { data, error } = await this.client
      .from('client_fees')
      .upsert(
        {
          client_id: input.clientId,
          amount: input.amount,
          due_day: input.dueDay,
          start_month: input.startMonth,
          paused: input.paused,
        },
        { onConflict: 'trainer_id,client_id' }
      )
      .select(FEE_COLUMNS)
      .single()
    if (error) throw new Error(`Failed to save the fee: ${error.message}`)
    return toClientFee(data as ClientFeeRow)
  }

  async removeFee(clientId: string): Promise<void> {
    const userId = await getCurrentUserId(this.client)
    const { error } = await this.client.from('client_fees').delete().eq('trainer_id', userId).eq('client_id', clientId)
    if (error) throw new Error(`Failed to remove the fee: ${error.message}`)
  }

  async ensureCharges(today: string): Promise<number> {
    const { data, error } = await this.client.rpc('ensure_client_charges', { p_today: today })
    if (error) throw new Error(`Failed to create this month's charges: ${error.message}`)
    return Number(data ?? 0)
  }

  async listCharges(): Promise<ClientCharge[]> {
    const userId = await getCurrentUserId(this.client)
    const rows = await allRows<ClientChargeRow>('Failed to load charges', (from, to) =>
      this.client.from('client_charges').select(CHARGE_COLUMNS).eq('trainer_id', userId).order('id').range(from, to)
    )
    return rows.map(toClientCharge)
  }

  async listPayments(): Promise<ClientPayment[]> {
    const userId = await getCurrentUserId(this.client)
    const rows = await allRows<ClientPaymentRow>('Failed to load payments', (from, to) =>
      this.client.from('client_payments').select(PAYMENT_COLUMNS).eq('trainer_id', userId).order('id').range(from, to)
    )
    return rows.map(toClientPayment)
  }

  async recordPayment(input: RecordPaymentInput): Promise<ClientPayment> {
    const { data, error } = await this.client
      .from('client_payments')
      .insert({ charge_id: input.chargeId, amount: input.amount, paid_on: input.paidOn, method: input.method, note: input.note })
      .select(PAYMENT_COLUMNS)
      .single()
    if (error) throw paymentError(error, 'Failed to record the payment')
    return toClientPayment(data as ClientPaymentRow)
  }

  async updatePayment(paymentId: string, input: PaymentInput): Promise<ClientPayment> {
    const { data, error } = await this.client
      .from('client_payments')
      .update({ amount: input.amount, paid_on: input.paidOn, method: input.method, note: input.note })
      .eq('id', paymentId)
      .select(PAYMENT_COLUMNS)
      .single()
    if (error) throw paymentError(error, 'Failed to save the payment')
    return toClientPayment(data as ClientPaymentRow)
  }

  async deletePayment(paymentId: string): Promise<void> {
    const { error } = await this.client.from('client_payments').delete().eq('id', paymentId)
    if (error) throw new Error(`Failed to remove the payment: ${error.message}`)
  }

  async listClaims(): Promise<ClientPaymentClaim[]> {
    const userId = await getCurrentUserId(this.client)
    const { data, error } = await this.client.from('client_payment_claims').select(CLAIM_COLUMNS).eq('trainer_id', userId)
    if (error) throw new Error(`Failed to load claims: ${error.message}`)
    return ((data ?? []) as ClientPaymentClaimRow[]).map(toClientPaymentClaim)
  }

  async decideClaim(claimId: string, confirm: boolean): Promise<void> {
    const { error } = await this.client.rpc('decide_payment_claim', { p_claim: claimId, p_confirm: confirm })
    if (error) throw paymentError(error, 'Failed to answer the claim')
  }

  async myOpenCharges(today: string): Promise<MyCharges> {
    const { data, error } = await this.client.rpc('my_open_charges', { p_today: today })
    if (error) throw new Error(`Failed to load what you owe: ${error.message}`)
    return toMyCharges((data ?? []) as MyOpenChargeRow[])
  }

  async claimPayment(input: ClaimInput): Promise<void> {
    const { error } = await this.client.rpc('claim_payment', {
      p_charge: input.chargeId,
      p_amount: input.amount,
      p_paid_on: input.paidOn,
      p_note: input.note,
    })
    if (error) throw paymentError(error, 'Failed to send your payment')
  }

  async withdrawClaim(claimId: string): Promise<void> {
    const { error } = await this.client.from('client_payment_claims').delete().eq('id', claimId)
    if (error) throw new Error(`Failed to withdraw the claim: ${error.message}`)
  }

  async addExtraCharge(input: ExtraChargeInput): Promise<ClientCharge> {
    const { data, error } = await this.client
      .from('client_charges')
      .insert({ client_id: input.clientId, kind: 'extra', description: input.description, amount: input.amount, due_date: input.dueDate })
      .select(CHARGE_COLUMNS)
      .single()
    if (error) throw new Error(`Failed to add the charge: ${error.message}`)
    return toClientCharge(data as ClientChargeRow)
  }

  async deleteCharge(chargeId: string): Promise<void> {
    const { error } = await this.client.from('client_charges').delete().eq('id', chargeId)
    if (error) {
      if (error.code === '23503') throw new AppError('chargeHasPayments', error.message)
      throw new Error(`Failed to remove the charge: ${error.message}`)
    }
  }
}
