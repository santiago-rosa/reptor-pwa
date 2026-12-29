import { describe, it, expect, vi } from 'vitest'
import {
  addDays,
  chargeStanding,
  clientStanding,
  localDate,
  myChargeStanding,
  newestChargesFirst,
  type ClientPaymentClaim,
  type MyCharge,
  type ClientCharge,
  type ClientPayment,
} from '../../entities/ClientPayments'
import {
  AddExtraCharge,
  ClaimPayment,
  DecidePaymentClaim,
  LoadMyCharges,
  WithdrawPaymentClaim,
  DeleteClientCharge,
  DeleteClientPayment,
  LoadClientCharges,
  RecordClientPayment,
  UpdateClientPayment,
} from '../ManageClientCharges'
import type { IPaymentRepository } from '../../repositories/IPaymentRepository'

const charge = (over: Partial<ClientCharge> = {}): ClientCharge => ({
  id: 'ch1', clientId: 'c', kind: 'monthly', month: '2026-12-01', description: null, amount: 1000, dueDate: '2026-12-10', ...over,
})
const payment = (amount: number, over: Partial<ClientPayment> = {}): ClientPayment => ({
  id: `p${amount}`, chargeId: 'ch1', clientId: 'c', amount, paidOn: '2026-12-05', method: 'transfer', note: null, ...over,
})

describe('dates (P42.2)', () => {
  it('localDate is the local calendar day', () => {
    expect(localDate(new Date(2026, 11, 24, 23, 59))).toBe('2026-12-24')
    expect(localDate(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01')
  })
  it('addDays crosses month and year ends, and leap days', () => {
    expect(addDays('2026-12-28', 5)).toBe('2027-01-02')
    expect(addDays('2026-03-03', -7)).toBe('2026-02-24')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-12-10', 0)).toBe('2026-12-10')
  })
})

describe('chargeStanding (P42.2)', () => {
  const grace = 5
  it('is upcoming until 7 days before the due date, then due', () => {
    expect(chargeStanding(charge(), [], '2026-12-02', grace).state).toBe('upcoming')
    expect(chargeStanding(charge(), [], '2026-12-03', grace).state).toBe('due')
  })
  it('stays due through the grace days, and is overdue the day after', () => {
    expect(chargeStanding(charge(), [], '2026-12-15', grace).state).toBe('due')
    expect(chargeStanding(charge(), [], '2026-12-16', grace).state).toBe('overdue')
    expect(chargeStanding(charge(), [], '2026-12-11', 0).state).toBe('overdue')
  })
  it('works across a month end (due on the 28th, grace into the next month)', () => {
    const c = charge({ dueDate: '2026-12-28' })
    expect(chargeStanding(c, [], '2027-01-02', grace).state).toBe('due')
    expect(chargeStanding(c, [], '2027-01-03', grace).state).toBe('overdue')
  })
  it('adds up partial payments, ignoring other charges', () => {
    const s = chargeStanding(charge(), [payment(300.1), payment(200.2), payment(999, { chargeId: 'other' })], '2026-12-20', grace)
    expect(s).toEqual({ state: 'overdue', paid: 500.3, left: 499.7, partly: true })
  })
  it('is paid once the payments reach the amount, whatever the date', () => {
    expect(chargeStanding(charge(), [payment(400), payment(600)], '2027-06-01', grace)).toEqual({
      state: 'paid', paid: 1000, left: 0, partly: false,
    })
    expect(chargeStanding(charge({ amount: 0.3 }), [payment(0.1), payment(0.2)], '2027-06-01', grace).state).toBe('paid')
  })
})

describe('clientStanding (P42.2)', () => {
  const active = { kind: 'active' as const, amount: 1000, dueDay: 10 }
  const today = '2026-12-20'
  it('the most urgent open charge decides, and what is owed adds up', () => {
    const charges = [charge(), charge({ id: 'ch2', month: '2027-01-01', dueDate: '2026-12-24' })]
    expect(clientStanding(active, charges, [payment(100)], today, 5)).toEqual({ kind: 'overdue', owed: 1900, oldestDue: '2026-12-10' })
  })
  it('due when nothing is late yet', () => {
    expect(clientStanding(active, [charge({ dueDate: '2026-12-24' })], [], today, 5)).toEqual({ kind: 'due', owed: 1000, oldestDue: '2026-12-24' })
  })
  it('paid when nothing is owed now, even with an upcoming charge', () => {
    expect(clientStanding(active, [charge({ dueDate: '2027-01-10' })], [], today, 5).kind).toBe('paid')
    expect(clientStanding(active, [], [], today, 5).kind).toBe('paid')
  })
  it('no fee or a paused fee, unless something is still owed', () => {
    expect(clientStanding({ kind: 'none' }, [], [], today, 5).kind).toBe('none')
    expect(clientStanding({ kind: 'paused', amount: 1, dueDay: 10 }, [], [], today, 5).kind).toBe('paused')
    expect(clientStanding({ kind: 'paused', amount: 1, dueDay: 10 }, [charge()], [], today, 5).kind).toBe('overdue')
    // A fee that was removed, with everything paid
    expect(clientStanding({ kind: 'none' }, [charge()], [payment(1000)], today, 5).kind).toBe('paid')
  })
})

describe('newestChargesFirst', () => {
  it('orders by due date, newest first', () => {
    const list = [charge({ id: 'a', dueDate: '2026-10-10' }), charge({ id: 'b', dueDate: '2026-12-10' }), charge({ id: 'c', dueDate: '2026-11-10' })]
    expect(newestChargesFirst(list).map((c) => c.id)).toEqual(['b', 'c', 'a'])
  })
})

const repo = () => {
  const r = {
    ensureCharges: vi.fn(async () => 1),
    listCharges: vi.fn(async () => [charge()]),
    listPayments: vi.fn(async () => [payment(1)]),
    listClaims: vi.fn(async () => []),
    recordPayment: vi.fn(async (input) => ({ id: 'p', clientId: 'c', ...input })),
    updatePayment: vi.fn(async (id, input) => ({ id, chargeId: 'ch1', clientId: 'c', ...input })),
    deletePayment: vi.fn(async () => undefined),
    deleteCharge: vi.fn(async () => undefined),
    addExtraCharge: vi.fn(async (input) => ({ id: 'x1', kind: 'extra', month: null, ...input })),
    decideClaim: vi.fn(async () => undefined),
    myOpenCharges: vi.fn(async () => ({ charges: [], coaches: [] })),
    claimPayment: vi.fn(async () => undefined),
    withdrawClaim: vi.fn(async () => undefined),
  }
  return r as typeof r & IPaymentRepository
}

describe('charge and payment use cases (P42.2)', () => {
  it('LoadClientCharges creates missing charges first, and still loads if that fails', async () => {
    const r = repo()
    await expect(new LoadClientCharges(r).execute('2026-12-24')).resolves.toEqual({ charges: [charge()], payments: [payment(1)], claims: [] })
    expect(r.ensureCharges).toHaveBeenCalledWith('2026-12-24')
    r.ensureCharges.mockRejectedValueOnce(new Error('offline'))
    await expect(new LoadClientCharges(r).execute('2026-12-24')).resolves.toMatchObject({ charges: [charge()] })
    await expect(new LoadClientCharges(r).execute('24/12/2026')).rejects.toThrow('Invalid date')
  })

  it('RecordClientPayment trims the note, rounds to cents and checks what is left', async () => {
    const r = repo()
    const uc = new RecordClientPayment(r)
    await uc.execute({ chargeId: 'ch1', amount: 99.999, paidOn: '2026-12-24', method: 'cash', note: '  ok ' }, 100)
    expect(r.recordPayment).toHaveBeenCalledWith({ chargeId: 'ch1', amount: 100, paidOn: '2026-12-24', method: 'cash', note: 'ok' })
    const base = { chargeId: 'ch1', amount: 10, paidOn: '2026-12-24', method: 'cash' as const, note: null }
    await expect(uc.execute({ ...base, amount: 101 }, 100)).rejects.toMatchObject({ code: 'paymentTooLarge' })
    await expect(uc.execute({ ...base, amount: 0 })).rejects.toMatchObject({ code: 'paymentAmountInvalid' })
    await expect(uc.execute({ ...base, paidOn: '' })).rejects.toMatchObject({ code: 'paymentDateRequired' })
    await expect(uc.execute({ ...base, note: 'n'.repeat(501) })).rejects.toMatchObject({ code: 'notesTooLong' })
    await expect(uc.execute({ ...base, method: 'crypto' as never })).rejects.toThrow('Unknown payment method')
    await expect(uc.execute({ ...base, chargeId: '' })).rejects.toThrow('Charge ID is required')
  })

  it('UpdateClientPayment, DeleteClientPayment and DeleteClientCharge pass through', async () => {
    const r = repo()
    await new UpdateClientPayment(r).execute('p1', { amount: 5, paidOn: '2026-12-01', method: 'other', note: '' })
    expect(r.updatePayment).toHaveBeenCalledWith('p1', { amount: 5, paidOn: '2026-12-01', method: 'other', note: null })
    await new DeleteClientPayment(r).execute('p1')
    expect(r.deletePayment).toHaveBeenCalledWith('p1')
    await new DeleteClientCharge(r).execute('ch1')
    expect(r.deleteCharge).toHaveBeenCalledWith('ch1')
    await expect(new DeleteClientCharge(r).execute('')).rejects.toThrow('Charge ID is required')
  })
})

describe('AddExtraCharge (P42.4)', () => {
  const base = { clientId: 'c', description: 'Extra session', amount: 300, dueDate: '2026-12-31' }

  it('trims the description and rounds to cents', async () => {
    const r = repo()
    await new AddExtraCharge(r).execute({ ...base, description: '  Extra session ', amount: 299.999 })
    expect(r.addExtraCharge).toHaveBeenCalledWith({ clientId: 'c', description: 'Extra session', amount: 300, dueDate: '2026-12-31' })
  })

  it('refuses what the database would, with a readable reason', async () => {
    const uc = new AddExtraCharge(repo())
    await expect(uc.execute({ ...base, description: '   ' })).rejects.toMatchObject({ code: 'chargeDescriptionRequired' })
    await expect(uc.execute({ ...base, description: 'x'.repeat(121) })).rejects.toMatchObject({ code: 'chargeDescriptionTooLong', params: { max: 120 } })
    await expect(uc.execute({ ...base, amount: 0 })).rejects.toMatchObject({ code: 'paymentAmountInvalid' })
    await expect(uc.execute({ ...base, amount: Number.NaN })).rejects.toMatchObject({ code: 'paymentAmountInvalid' })
    await expect(uc.execute({ ...base, dueDate: '' })).rejects.toMatchObject({ code: 'chargeDueDateRequired' })
    await expect(uc.execute({ ...base, clientId: '' })).rejects.toThrow('Client ID is required')
  })
})

describe('claims (P42.5)', () => {
  const claim = (over: Partial<ClientPaymentClaim> = {}): ClientPaymentClaim => ({
    id: 'k1', chargeId: 'ch1', clientId: 'c', amount: 1000, paidOn: '2026-12-20', note: null, status: 'pending', ...over,
  })
  const fee = { kind: 'active' as const, amount: 1000, dueDay: 10 }

  it('a pending claim makes an open charge wait for confirmation; a rejected one doesn\'t', () => {
    expect(chargeStanding(charge(), [], '2026-12-28', 5, [claim()]).state).toBe('waiting')
    expect(chargeStanding(charge(), [], '2026-12-28', 5, [claim({ status: 'rejected' })]).state).toBe('overdue')
    expect(chargeStanding(charge(), [], '2026-12-28', 5, [claim({ chargeId: 'other' })]).state).toBe('overdue')
    // Paid wins: nothing left to confirm
    expect(chargeStanding(charge(), [payment(1000)], '2026-12-28', 5, [claim()]).state).toBe('paid')
  })

  it('a client waits for confirmation unless something else is overdue', () => {
    const late = charge({ id: 'late', dueDate: '2026-11-10' })
    const now = charge({ id: 'now', dueDate: '2026-12-10' })
    expect(clientStanding(fee, [now], [], '2026-12-28', 5, [claim({ chargeId: 'now' })])).toEqual({ kind: 'waiting', owed: 1000, oldestDue: '2026-12-10' })
    expect(clientStanding(fee, [late, now], [], '2026-12-28', 5, [claim({ chargeId: 'now' })])).toMatchObject({ kind: 'overdue', owed: 2000 })
    expect(clientStanding(fee, [now], [], '2026-12-05', 5, [claim({ chargeId: 'now' })]).kind).toBe('waiting')
  })

  it('the client sees the same state as the coach', () => {
    const mine: MyCharge = {
      id: 'ch1', coachId: 'k', kind: 'monthly', month: '2026-12-01', description: null, amount: 1000, dueDate: '2026-12-10', paid: 400, claim: null,
    }
    expect(myChargeStanding(mine, '2026-12-28', 5)).toEqual({ state: 'overdue', paid: 400, left: 600, partly: true })
    expect(myChargeStanding({ ...mine, claim: { id: 'k1', amount: 600, paidOn: '2026-12-28', note: null, status: 'pending' } }, '2026-12-28', 5).state).toBe('waiting')
    expect(myChargeStanding({ ...mine, paid: 0 }, '2026-12-01', 5)).toEqual({ state: 'upcoming', paid: 0, left: 1000, partly: false })
  })

  it('ClaimPayment trims the note, rounds to cents and checks what is left', async () => {
    const r = repo()
    const uc = new ClaimPayment(r)
    await uc.execute({ chargeId: 'ch1', amount: 599.999, paidOn: '2026-12-28', note: '  sent  ' }, 600)
    expect(r.claimPayment).toHaveBeenCalledWith({ chargeId: 'ch1', amount: 600, paidOn: '2026-12-28', note: 'sent' })
    const base = { chargeId: 'ch1', amount: 10, paidOn: '2026-12-28', note: null }
    await expect(uc.execute({ ...base, amount: 601 }, 600)).rejects.toMatchObject({ code: 'paymentTooLarge' })
    await expect(uc.execute({ ...base, amount: -1 })).rejects.toMatchObject({ code: 'paymentAmountInvalid' })
    await expect(uc.execute({ ...base, paidOn: '' })).rejects.toMatchObject({ code: 'paymentDateRequired' })
    await expect(uc.execute({ ...base, note: 'n'.repeat(301) })).rejects.toMatchObject({ code: 'notesTooLong', params: { max: 300 } })
    await expect(uc.execute({ ...base, chargeId: '' })).rejects.toThrow('Charge ID is required')
  })

  it('LoadMyCharges, WithdrawPaymentClaim and DecidePaymentClaim pass through', async () => {
    const r = repo()
    await expect(new LoadMyCharges(r).execute('2026-12-28')).resolves.toEqual({ charges: [], coaches: [] })
    expect(r.myOpenCharges).toHaveBeenCalledWith('2026-12-28')
    await expect(new LoadMyCharges(r).execute('28/12')).rejects.toThrow('Invalid date')
    await new WithdrawPaymentClaim(r).execute('k1')
    expect(r.withdrawClaim).toHaveBeenCalledWith('k1')
    await new DecidePaymentClaim(r).execute('k1', true)
    expect(r.decideClaim).toHaveBeenCalledWith('k1', true)
    await expect(new DecidePaymentClaim(r).execute('', false)).rejects.toThrow('Claim ID is required')
    await expect(new WithdrawPaymentClaim(r).execute('')).rejects.toThrow('Claim ID is required')
  })
})

