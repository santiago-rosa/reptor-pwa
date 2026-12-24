import {
  DUE_DAY_MAX,
  FEE_MAX,
  GRACE_DAYS_MAX,
  PAYMENT_ALIAS_MAX,
  PAYMENT_HOLDER_MAX,
  PAYMENT_INSTRUCTIONS_MAX,
  type PaymentSettings,
  type PaymentSettingsInput,
} from '../entities/ClientPayments'
import type { IPaymentRepository } from '../repositories/IPaymentRepository'
import { AppError } from '../errors'

const CURRENCY = /^[A-Z]{3}$/

/** A fee: a positive amount, at most 2 decimals (rounded), within the database's range */
export function checkFee(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0 || amount > FEE_MAX) {
    throw new AppError('feeAmountInvalid', 'The fee must be a positive amount')
  }
  return Math.round(amount * 100) / 100
}

export function checkDueDay(day: number): number {
  if (!Number.isInteger(day) || day < 1 || day > DUE_DAY_MAX) {
    throw new AppError('dueDayInvalid', `The due day must be between 1 and ${DUE_DAY_MAX}`, { max: DUE_DAY_MAX })
  }
  return day
}

const optionalText = (value: string | null, max: number, code: 'paymentAliasTooLong' | 'paymentHolderTooLong' | 'notesTooLong') => {
  const text = value?.trim() || null
  if (text && text.length > max) throw new AppError(code, `At most ${max} characters`, { max })
  return text
}

/** The coach's payment settings (P42.1); null until saved */
export class GetPaymentSettings {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  execute(): Promise<PaymentSettings | null> {
    return this.repo.getSettings()
  }
}

/** The coach saves how they get paid and the defaults for every client's fee (P42.1) */
export class SavePaymentSettings {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(input: PaymentSettingsInput): Promise<PaymentSettings> {
    if (!CURRENCY.test(input.currency)) throw new Error(`Unknown currency: ${input.currency}`)
    if (!Number.isInteger(input.graceDays) || input.graceDays < 0 || input.graceDays > GRACE_DAYS_MAX) {
      throw new AppError('graceDaysInvalid', `Grace days must be between 0 and ${GRACE_DAYS_MAX}`, { max: GRACE_DAYS_MAX })
    }
    return this.repo.saveSettings({
      currency: input.currency,
      paymentAlias: optionalText(input.paymentAlias, PAYMENT_ALIAS_MAX, 'paymentAliasTooLong'),
      paymentHolder: optionalText(input.paymentHolder, PAYMENT_HOLDER_MAX, 'paymentHolderTooLong'),
      paymentInstructions: optionalText(input.paymentInstructions, PAYMENT_INSTRUCTIONS_MAX, 'notesTooLong'),
      defaultFee: input.defaultFee === null ? null : checkFee(input.defaultFee),
      dueDay: checkDueDay(input.dueDay),
      graceDays: input.graceDays,
    })
  }
}
