import {
  PAYMENT_NOTE_MAX,
  PAYMENT_PLAN_MAX,
  SUBSCRIPTION_STATUSES,
  type CoachSubscription,
  type SetCoachSubscriptionInput,
} from '../entities/CoachSubscription'
import type { IAdminRepository } from '../repositories/IAdminRepository'
import { AppError } from '../errors'

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** The admin records a coach's payment (P33.4). Only the admin may: the database refuses anyone else. */
export class SetCoachSubscription {
  private readonly repo: IAdminRepository

  constructor(repo: IAdminRepository) {
    this.repo = repo
  }

  async execute(input: SetCoachSubscriptionInput): Promise<CoachSubscription> {
    if (!input.coachId) throw new Error('Coach ID is required')
    if (!SUBSCRIPTION_STATUSES.includes(input.status)) throw new Error(`Unknown payment status: ${input.status}`)
    if (input.paidUntil && !DATE.test(input.paidUntil)) throw new Error(`Invalid paid-until date: ${input.paidUntil}`)
    const plan = input.plan?.trim() || null
    const note = input.note?.trim() || null
    if (plan && plan.length > PAYMENT_PLAN_MAX) {
      throw new AppError('paymentPlanTooLong', `The plan can be at most ${PAYMENT_PLAN_MAX} characters`, { max: PAYMENT_PLAN_MAX })
    }
    if (note && note.length > PAYMENT_NOTE_MAX) {
      throw new AppError('notesTooLong', `Notes can be at most ${PAYMENT_NOTE_MAX} characters`, { max: PAYMENT_NOTE_MAX })
    }
    return this.repo.setSubscription({ ...input, plan, note, paidUntil: input.paidUntil || null })
  }
}
