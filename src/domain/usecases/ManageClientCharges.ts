import {
  FEE_MAX,
  PAYMENT_METHODS,
  PAYMENT_NOTE_MAX,
  type ClientCharge,
  type ClientPayment,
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
 * The coach's charges and payments (P42.2). Creates any missing monthly charges first; if that
 * fails, what's already there still loads.
 */
export class LoadClientCharges {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(today: string): Promise<{ charges: ClientCharge[]; payments: ClientPayment[] }> {
    if (!DATE.test(today)) throw new Error(`Invalid date: ${today}`)
    try {
      await this.repo.ensureCharges(today)
    } catch {
      // The list below still shows what exists; the next load tries again
    }
    const [charges, payments] = await Promise.all([this.repo.listCharges(), this.repo.listPayments()])
    return { charges, payments }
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
