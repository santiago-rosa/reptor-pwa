import type { ClientFee, ClientFeeInput, PaymentSettings, PaymentSettingsInput } from '../entities/ClientPayments'

/**
 * Client payments for coaches (Epic 42), always the signed-in coach's own. The database keeps
 * them private to that coach and accepts a fee only for a current client.
 */
export interface IPaymentRepository {
  /** Null until the coach saves settings */
  getSettings(): Promise<PaymentSettings | null>
  saveSettings(input: PaymentSettingsInput): Promise<PaymentSettings>
  /** Every fee the coach has set, including clients who left */
  listFees(): Promise<ClientFee[]>
  setFee(input: ClientFeeInput): Promise<ClientFee>
  removeFee(clientId: string): Promise<void>
}
