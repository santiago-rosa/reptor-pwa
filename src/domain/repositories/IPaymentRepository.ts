import type {
  ClaimInput,
  ClientCharge,
  ClientPaymentClaim,
  ExtraChargeInput,
  ClientFee,
  ClientFeeInput,
  ClientPayment,
  PaymentInput,
  PaymentSettings,
  PaymentSettingsInput,
  RecordPaymentInput,
  MyCharges,
} from '../entities/ClientPayments'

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
  /** Creates the coach's missing monthly charges up to `today` (P42.2); returns how many */
  ensureCharges(today: string): Promise<number>
  /** Every charge of the coach's clients, including clients who left */
  listCharges(): Promise<ClientCharge[]>
  listPayments(): Promise<ClientPayment[]>
  /** Refused with `paymentTooLarge` when it's more than what's left on the charge */
  recordPayment(input: RecordPaymentInput): Promise<ClientPayment>
  updatePayment(paymentId: string, input: PaymentInput): Promise<ClientPayment>
  deletePayment(paymentId: string): Promise<void>
  /** The coach's clients' "I paid" claims (P42.5) */
  listClaims(): Promise<ClientPaymentClaim[]>
  /** The coach confirms a pending claim (it becomes a payment; `paymentTooLarge` if it no longer fits) or rejects it */
  decideClaim(claimId: string, confirm: boolean): Promise<void>
  /** The client's open and upcoming charges, creating missing ones first, with their coaches' details (P42.5) */
  myOpenCharges(today: string): Promise<MyCharges>
  /** The client says they paid; replaces their last claim on the charge */
  claimPayment(input: ClaimInput): Promise<void>
  /** The client withdraws their claim */
  withdrawClaim(claimId: string): Promise<void>
  /** A one-off charge for a current client (P42.4) */
  addExtraCharge(input: ExtraChargeInput): Promise<ClientCharge>
  /** Refused with `chargeHasPayments` while it has payments */
  deleteCharge(chargeId: string): Promise<void>
}
