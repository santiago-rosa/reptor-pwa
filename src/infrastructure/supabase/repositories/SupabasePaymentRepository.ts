import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClientFee, ClientFeeInput, PaymentSettings, PaymentSettingsInput } from '@/domain/entities/ClientPayments'
import type { IPaymentRepository } from '@/domain/repositories/IPaymentRepository'
import type { ClientFeeRow, CoachPaymentSettingsRow } from '../types/PaymentRow'
import { getCurrentUserId } from '../currentUser'

const SETTINGS_COLUMNS = 'trainer_id, currency, payment_alias, payment_holder, payment_instructions, default_fee, due_day, grace_days'
const FEE_COLUMNS = 'trainer_id, client_id, amount, due_day, start_month, paused'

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

/**
 * Client payments (Epic 42), the signed-in coach's own. `trainer_id` is never sent: the database
 * fills it with the caller and RLS refuses anything else.
 */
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
}
