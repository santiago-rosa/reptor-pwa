import {
  CHARGE_DESCRIPTION_MAX,
  CLAIM_NOTE_MAX,
  FEE_MAX,
  PAYMENT_METHODS,
  PAYMENT_NOTE_MAX,
  type ClientCharge,
  type ClaimInput,
  type ClientPayment,
  type ClientPaymentClaim,
  type MyCharges,
  type ExtraChargeInput,
  type PaymentInput,
  type RecordPaymentInput,
} from '../entities/ClientPayments'
import type { IPaymentRepository } from '../repositories/IPaymentRepository'
import { AppError } from '../errors'

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Checks a payment the way the database will, so the user gets a readable reason first */
export function checkPayment(input: PaymentInput, left?: number): PaymentInput {
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > FEE_MAX) {
    throw new AppError('paymentAmountInvalid', 'The payment must be a positive amount')
  }
  const amount = Math.round(input.amount * 100) / 100
  if (left !== undefined && amount > left) {
    throw new AppError('paymentTooLarge', 'The payment is more than what is left on the charge')
  }
  if (!DATE.test(input.paidOn)) throw new AppError('paymentDateRequired', 'Pick the day it was paid')
  if (!PAYMENT_METHODS.includes(input.method)) throw new Error(`Unknown payment method: ${input.method}`)
  const note = input.note?.trim() || null
  if (note && note.length > PAYMENT_NOTE_MAX) {
    throw new AppError('notesTooLong', `Notes can be at most ${PAYMENT_NOTE_MAX} characters`, { max: PAYMENT_NOTE_MAX })
  }
  return { amount, paidOn: input.paidOn, method: input.method, note }
}

/**
 * The coach's charges, payments and (P42.5) clients' claims. Creates any missing monthly charges
 * first; if that fails, what's already there still loads.
 */
export class LoadClientCharges {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(today: string): Promise<{ charges: ClientCharge[]; payments: ClientPayment[]; claims: ClientPaymentClaim[] }> {
    if (!DATE.test(today)) throw new Error(`Invalid date: ${today}`)
    try {
      await this.repo.ensureCharges(today)
    } catch {
      // The list below still shows what exists; the next load tries again
    }
    const [charges, payments, claims] = await Promise.all([this.repo.listCharges(), this.repo.listPayments(), this.repo.listClaims()])
    return { charges, payments, claims }
  }
}

/** The coach records money received against a charge (P42.2); `left` is what the charge still owes */
export class RecordClientPayment {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(input: RecordPaymentInput, left?: number): Promise<ClientPayment> {
    if (!input.chargeId) throw new Error('Charge ID is required')
    return this.repo.recordPayment({ chargeId: input.chargeId, ...checkPayment(input, left) })
  }
}

/** The coach corrects a payment (P42.2); `left` is what the charge would owe without it */
export class UpdateClientPayment {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(paymentId: string, input: PaymentInput, left?: number): Promise<ClientPayment> {
    if (!paymentId) throw new Error('Payment ID is required')
    return this.repo.updatePayment(paymentId, checkPayment(input, left))
  }
}

export class DeleteClientPayment {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(paymentId: string): Promise<void> {
    if (!paymentId) throw new Error('Payment ID is required')
    await this.repo.deletePayment(paymentId)
  }
}

/** Checks an extra charge the way the database will (P42.4) */
export function checkExtraCharge(input: ExtraChargeInput): ExtraChargeInput {
  const description = input.description.trim()
  if (!description) throw new AppError('chargeDescriptionRequired', 'Say what the charge is for')
  if (description.length > CHARGE_DESCRIPTION_MAX) {
    throw new AppError('chargeDescriptionTooLong', `At most ${CHARGE_DESCRIPTION_MAX} characters`, { max: CHARGE_DESCRIPTION_MAX })
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > FEE_MAX) {
    throw new AppError('paymentAmountInvalid', 'The charge must be a positive amount')
  }
  if (!DATE.test(input.dueDate)) throw new AppError('chargeDueDateRequired', 'Pick the due date')
  return { clientId: input.clientId, description, amount: Math.round(input.amount * 100) / 100, dueDate: input.dueDate }
}

/** The coach adds a one-off charge to a current client (P42.4) */
export class AddExtraCharge {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(input: ExtraChargeInput): Promise<ClientCharge> {
    if (!input.clientId) throw new Error('Client ID is required')
    return this.repo.addExtraCharge(checkExtraCharge(input))
  }
}

/** Removes a charge with no payments (P42.2); a monthly one isn't created again */
export class DeleteClientCharge {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(chargeId: string): Promise<void> {
    if (!chargeId) throw new Error('Charge ID is required')
    await this.repo.deleteCharge(chargeId)
  }
}

/** The coach confirms a client's "I paid" (it becomes a payment) or rejects it (P42.5) */
export class DecidePaymentClaim {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(claimId: string, confirm: boolean): Promise<void> {
    if (!claimId) throw new Error('Claim ID is required')
    await this.repo.decideClaim(claimId, confirm)
  }
}

// ---------------------------------------------------------------------------
// The client's side (P42.5)
// ---------------------------------------------------------------------------

/** What the client owes their coaches, creating this month's charges first */
export class LoadMyCharges {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(today: string): Promise<MyCharges> {
    if (!DATE.test(today)) throw new Error(`Invalid date: ${today}`)
    return this.repo.myOpenCharges(today)
  }
}

/** Checks a claim the way the database will; `left` is what the charge still owes */
export function checkClaim(input: ClaimInput, left?: number): ClaimInput {
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > FEE_MAX) {
    throw new AppError('paymentAmountInvalid', 'The payment must be a positive amount')
  }
  const amount = Math.round(input.amount * 100) / 100
  if (left !== undefined && amount > left) {
    throw new AppError('paymentTooLarge', 'The payment is more than what is left on the charge')
  }
  if (!DATE.test(input.paidOn)) throw new AppError('paymentDateRequired', 'Pick the day it was paid')
  const note = input.note?.trim() || null
  if (note && note.length > CLAIM_NOTE_MAX) {
    throw new AppError('notesTooLong', `Notes can be at most ${CLAIM_NOTE_MAX} characters`, { max: CLAIM_NOTE_MAX })
  }
  return { chargeId: input.chargeId, amount, paidOn: input.paidOn, note }
}

/** The client tells their coach "I paid" (P42.5) */
export class ClaimPayment {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(input: ClaimInput, left?: number): Promise<void> {
    if (!input.chargeId) throw new Error('Charge ID is required')
    await this.repo.claimPayment(checkClaim(input, left))
  }
}

export class WithdrawPaymentClaim {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(claimId: string): Promise<void> {
    if (!claimId) throw new Error('Claim ID is required')
    await this.repo.withdrawClaim(claimId)
  }
}

