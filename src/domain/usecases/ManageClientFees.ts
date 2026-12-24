import type { ClientFee, ClientFeeInput } from '../entities/ClientPayments'
import type { IPaymentRepository } from '../repositories/IPaymentRepository'
import { checkDueDay, checkFee } from './ManagePaymentSettings'

const MONTH_START = /^\d{4}-(0[1-9]|1[0-2])-01$/

/** Every fee the coach has set (P42.1), including clients who left */
export class GetClientFees {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  execute(): Promise<ClientFee[]> {
    return this.repo.listFees()
  }
}

/** The coach sets what a current client pays each month (P42.1). The database refuses anyone else. */
export class SetClientFee {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(input: ClientFeeInput): Promise<ClientFee> {
    if (!input.clientId) throw new Error('Client ID is required')
    if (!MONTH_START.test(input.startMonth)) throw new Error(`Invalid start month: ${input.startMonth}`)
    return this.repo.setFee({
      clientId: input.clientId,
      amount: input.amount === null ? null : checkFee(input.amount),
      dueDay: input.dueDay === null ? null : checkDueDay(input.dueDay),
      startMonth: input.startMonth,
      paused: input.paused,
    })
  }
}

/** The coach removes a client's fee (P42.1) */
export class RemoveClientFee {
  private readonly repo: IPaymentRepository

  constructor(repo: IPaymentRepository) {
    this.repo = repo
  }

  async execute(clientId: string): Promise<void> {
    if (!clientId) throw new Error('Client ID is required')
    await this.repo.removeFee(clientId)
  }
}
