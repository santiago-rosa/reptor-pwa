import { describe, it, expect, vi } from 'vitest'
import { GetPaymentSettings, SavePaymentSettings } from '../ManagePaymentSettings'
import { GetClientFees, RemoveClientFee, SetClientFee } from '../ManageClientFees'
import {
  DEFAULT_PAYMENT_SETTINGS,
  feeState,
  monthStart,
  type ClientFee,
  type PaymentSettings,
} from '../../entities/ClientPayments'
import type { IPaymentRepository } from '../../repositories/IPaymentRepository'

const settings = (over: Partial<PaymentSettings> = {}): PaymentSettings => ({ ...DEFAULT_PAYMENT_SETTINGS, ...over })
const fee = (over: Partial<ClientFee> = {}): ClientFee => ({
  clientId: 'c', amount: null, dueDay: null, startMonth: '2026-12-01', paused: false, ...over,
})

const repo = () => {
  const r = {
    getSettings: vi.fn(async () => null),
    saveSettings: vi.fn(async (input: PaymentSettings) => input),
    listFees: vi.fn(async () => [] as ClientFee[]),
    setFee: vi.fn(async (input: ClientFee) => input),
    removeFee: vi.fn(async () => undefined),
  }
  return r as typeof r & IPaymentRepository
}

describe('feeState (P42.1)', () => {
  it('no fee, or a default fee the coach has not set, is no fee', () => {
    expect(feeState(null, settings({ defaultFee: 100 }))).toEqual({ kind: 'none' })
    expect(feeState(fee(), settings())).toEqual({ kind: 'none' })
    expect(feeState(fee(), null)).toEqual({ kind: 'none' })
  })
  it('uses the coach defaults for what the client fee leaves out', () => {
    expect(feeState(fee(), settings({ defaultFee: 40000, dueDay: 5 }))).toEqual({ kind: 'active', amount: 40000, dueDay: 5 })
    expect(feeState(fee({ amount: 38000, dueDay: 20 }), settings({ defaultFee: 40000, dueDay: 5 }))).toEqual({
      kind: 'active', amount: 38000, dueDay: 20,
    })
  })
  it('without settings, a custom amount is due on the 10th', () => {
    expect(feeState(fee({ amount: 100 }), null)).toEqual({ kind: 'active', amount: 100, dueDay: 10 })
  })
  it('a paused fee is paused, with or without an amount', () => {
    expect(feeState(fee({ paused: true, amount: 100 }), null)).toEqual({ kind: 'paused', amount: 100, dueDay: 10 })
    expect(feeState(fee({ paused: true }), null)).toEqual({ kind: 'paused', amount: null, dueDay: 10 })
  })
})

describe('monthStart', () => {
  it('is the first of the local month', () => {
    expect(monthStart(new Date(2026, 11, 24))).toBe('2026-12-01')
    expect(monthStart(new Date(2027, 0, 1))).toBe('2027-01-01')
  })
})

describe('SavePaymentSettings (P42.1)', () => {
  it('trims the text fields, stores blanks as null and rounds the fee to cents', async () => {
    const r = repo()
    await new SavePaymentSettings(r).execute(
      settings({ paymentAlias: '  juan.mp ', paymentHolder: '   ', paymentInstructions: '', defaultFee: 40000.456 })
    )
    expect(r.saveSettings).toHaveBeenCalledWith(
      settings({ paymentAlias: 'juan.mp', paymentHolder: null, paymentInstructions: null, defaultFee: 40000.46 })
    )
  })

  it('refuses what the database would, with codes the user can read', async () => {
    const uc = new SavePaymentSettings(repo())
    await expect(uc.execute(settings({ defaultFee: 0 }))).rejects.toMatchObject({ code: 'feeAmountInvalid' })
    await expect(uc.execute(settings({ defaultFee: Number.NaN }))).rejects.toMatchObject({ code: 'feeAmountInvalid' })
    await expect(uc.execute(settings({ dueDay: 29 }))).rejects.toMatchObject({ code: 'dueDayInvalid', params: { max: 28 } })
    await expect(uc.execute(settings({ dueDay: 1.5 }))).rejects.toMatchObject({ code: 'dueDayInvalid' })
    await expect(uc.execute(settings({ graceDays: -1 }))).rejects.toMatchObject({ code: 'graceDaysInvalid' })
    await expect(uc.execute(settings({ paymentAlias: 'a'.repeat(61) }))).rejects.toMatchObject({ code: 'paymentAliasTooLong' })
    await expect(uc.execute(settings({ paymentHolder: 'a'.repeat(101) }))).rejects.toMatchObject({ code: 'paymentHolderTooLong' })
    await expect(uc.execute(settings({ paymentInstructions: 'a'.repeat(301) }))).rejects.toMatchObject({
      code: 'notesTooLong', params: { max: 300 },
    })
    await expect(uc.execute(settings({ currency: 'ars' }))).rejects.toThrow('Unknown currency')
  })

  it('GetPaymentSettings reads them', async () => {
    const r = repo()
    expect(await new GetPaymentSettings(r).execute()).toBeNull()
    expect(r.getSettings).toHaveBeenCalled()
  })
})

describe('client fees (P42.1)', () => {
  it('SetClientFee keeps defaults as null and checks the amount, due day and month', async () => {
    const r = repo()
    const uc = new SetClientFee(r)
    await uc.execute(fee({ amount: 1234.567 }))
    expect(r.setFee).toHaveBeenCalledWith(fee({ amount: 1234.57 }))
    await expect(uc.execute(fee({ amount: -5 }))).rejects.toMatchObject({ code: 'feeAmountInvalid' })
    await expect(uc.execute(fee({ dueDay: 0 }))).rejects.toMatchObject({ code: 'dueDayInvalid' })
    await expect(uc.execute(fee({ startMonth: '2026-12-15' }))).rejects.toThrow('Invalid start month')
    await expect(uc.execute(fee({ clientId: '' }))).rejects.toThrow('Client ID is required')
  })

  it('GetClientFees lists and RemoveClientFee removes', async () => {
    const r = repo()
    await new GetClientFees(r).execute()
    expect(r.listFees).toHaveBeenCalled()
    await new RemoveClientFee(r).execute('c')
    expect(r.removeFee).toHaveBeenCalledWith('c')
    await expect(new RemoveClientFee(r).execute('')).rejects.toThrow('Client ID is required')
  })
})
