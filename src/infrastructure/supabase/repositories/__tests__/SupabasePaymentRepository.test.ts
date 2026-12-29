import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabasePaymentRepository, toClientFee, toMyCharges, toPaymentSettings } from '../SupabasePaymentRepository'

/** A chainable query builder that resolves to `result` wherever the chain ends */
const builder = (result: { data: unknown; error: { message: string } | null }) => {
  const b: Record<string, ReturnType<typeof vi.fn>> & { then?: unknown } = {}
  for (const m of ['select', 'eq', 'upsert', 'delete', 'insert', 'order', 'range']) b[m] = vi.fn(() => b)
  b.single = vi.fn(async () => result)
  b.maybeSingle = vi.fn(async () => result)
  b.then = (resolve: (r: unknown) => unknown) => Promise.resolve(result).then(resolve)
  return b
}

const withTable = (result: { data: unknown; error: { message: string } | null }) => {
  const b = builder(result)
  const from = vi.fn(() => b)
  return { b, from, repo: new SupabasePaymentRepository({ from } as unknown as SupabaseClient) }
}

const settingsRow = {
  trainer_id: 'test-user', currency: 'ARS', payment_alias: 'juan.mp', payment_holder: null, payment_instructions: null,
  default_fee: '40000.00', due_day: 10, grace_days: 5,
}
const feeRow = { trainer_id: 'test-user', client_id: 'c1', amount: null, due_day: 15, start_month: '2026-12-01', paused: false }

describe('SupabasePaymentRepository (P42.1)', () => {
  it('maps rows, turning numeric amounts into numbers', () => {
    expect(toPaymentSettings(settingsRow)).toEqual({
      currency: 'ARS', paymentAlias: 'juan.mp', paymentHolder: null, paymentInstructions: null, defaultFee: 40000, dueDay: 10, graceDays: 5,
    })
    expect(toClientFee({ ...feeRow, amount: 38000 })).toEqual({ clientId: 'c1', amount: 38000, dueDay: 15, startMonth: '2026-12-01', paused: false })
    expect(toClientFee(feeRow).amount).toBeNull()
  })

  it('reads the coach\'s own settings, or null', async () => {
    const { b, from, repo } = withTable({ data: null, error: null })
    await expect(repo.getSettings()).resolves.toBeNull()
    expect(from).toHaveBeenCalledWith('coach_payment_settings')
    expect(b.eq).toHaveBeenCalledWith('trainer_id', 'test-user')
  })

  it('upserts settings and fees without sending trainer_id', async () => {
    const s = withTable({ data: settingsRow, error: null })
    await s.repo.saveSettings(toPaymentSettings(settingsRow))
    const [settingsPayload, settingsOpts] = s.b.upsert!.mock.calls[0]!
    expect(settingsPayload).not.toHaveProperty('trainer_id')
    expect(settingsOpts).toEqual({ onConflict: 'trainer_id' })

    const f = withTable({ data: feeRow, error: null })
    await expect(f.repo.setFee(toClientFee(feeRow))).resolves.toEqual(toClientFee(feeRow))
    const [feePayload, feeOpts] = f.b.upsert!.mock.calls[0]!
    expect(feePayload).toEqual({ client_id: 'c1', amount: null, due_day: 15, start_month: '2026-12-01', paused: false })
    expect(feeOpts).toEqual({ onConflict: 'trainer_id,client_id' })
  })

  it('lists and removes the coach\'s fees', async () => {
    const list = withTable({ data: [feeRow], error: null })
    await expect(list.repo.listFees()).resolves.toEqual([toClientFee(feeRow)])
    const rm = withTable({ data: null, error: null })
    await rm.repo.removeFee('c1')
    expect(rm.b.delete).toHaveBeenCalled()
    expect(rm.b.eq).toHaveBeenCalledWith('client_id', 'c1')
  })

  it('surfaces the server\'s refusal', async () => {
    const { repo } = withTable({ data: null, error: { message: 'new row violates row-level security policy' } })
    await expect(repo.setFee(toClientFee(feeRow))).rejects.toThrow('row-level security')
    await expect(repo.listFees()).rejects.toThrow('row-level security')
  })
})

describe('SupabasePaymentRepository extra charges (P42.4)', () => {
  const row = { id: 'x1', client_id: 'c1', kind: 'extra', month: null, description: 'Extra session', amount: '300.00', due_date: '2026-12-31' }

  it('inserts an extra charge without sending trainer_id', async () => {
    const { b, from, repo } = withTable({ data: row, error: null })
    await expect(repo.addExtraCharge({ clientId: 'c1', description: 'Extra session', amount: 300, dueDate: '2026-12-31' })).resolves.toEqual({
      id: 'x1', clientId: 'c1', kind: 'extra', month: null, description: 'Extra session', amount: 300, dueDate: '2026-12-31',
    })
    expect(from).toHaveBeenCalledWith('client_charges')
    expect(b.insert).toHaveBeenCalledWith({ client_id: 'c1', kind: 'extra', description: 'Extra session', amount: 300, due_date: '2026-12-31' })
  })

  it('surfaces a refusal', async () => {
    const { repo } = withTable({ data: null, error: { message: 'new row violates row-level security policy' } })
    await expect(repo.addExtraCharge({ clientId: 'c1', description: 'x', amount: 1, dueDate: '2026-12-31' })).rejects.toThrow(
      'Failed to add the charge'
    )
  })
})

describe('SupabasePaymentRepository claims and the client\'s charges (P42.5)', () => {
  const withRpc = (result: { data: unknown; error: { message: string; code?: string } | null }) => {
    const rpc = vi.fn(async () => result)
    const { b, from } = withTable({ data: [], error: null })
    return { b, from, rpc, repo: new SupabasePaymentRepository({ from, rpc } as unknown as SupabaseClient) }
  }
  const row = (over: Record<string, unknown> = {}) => ({
    charge_id: 'ch1', trainer_id: 'k1', coach_name: 'Coach K', kind: 'monthly', month: '2026-12-01', description: null,
    amount: '1000.00', due_date: '2026-12-10', paid: '400.00', currency: 'ARS', payment_alias: 'k.mp', payment_holder: 'K',
    payment_instructions: null, grace_days: 5, claim_id: null, claim_amount: null, claim_paid_on: null, claim_note: null, claim_status: null,
    ...over,
  })

  it('groups the client\'s rows into charges and one entry per coach', () => {
    const mapped = toMyCharges([
      row(),
      row({ charge_id: 'ch2', kind: 'extra', month: null, description: 'Shirt', amount: '50', paid: '0',
        claim_id: 'kl', claim_amount: '50.00', claim_paid_on: '2026-12-28', claim_note: 'cash', claim_status: 'rejected' }),
      row({ charge_id: 'ch3', trainer_id: 'k2', coach_name: null, currency: 'USD', payment_alias: null, payment_holder: null }),
    ])
    expect(mapped.coaches).toEqual([
      { coachId: 'k1', coachName: 'Coach K', currency: 'ARS', paymentAlias: 'k.mp', paymentHolder: 'K', paymentInstructions: null, graceDays: 5 },
      { coachId: 'k2', coachName: null, currency: 'USD', paymentAlias: null, paymentHolder: null, paymentInstructions: null, graceDays: 5 },
    ])
    expect(mapped.charges[0]).toEqual({
      id: 'ch1', coachId: 'k1', kind: 'monthly', month: '2026-12-01', description: null, amount: 1000, dueDate: '2026-12-10', paid: 400, claim: null,
    })
    expect(mapped.charges[1]!.claim).toEqual({ id: 'kl', amount: 50, paidOn: '2026-12-28', note: 'cash', status: 'rejected' })
  })

  it('calls the claim functions, and maps an overpayment', async () => {
    const ok = withRpc({ data: [row()], error: null })
    await expect(ok.repo.myOpenCharges('2026-12-28')).resolves.toMatchObject({ charges: [{ id: 'ch1' }] })
    expect(ok.rpc).toHaveBeenCalledWith('my_open_charges', { p_today: '2026-12-28' })
    await ok.repo.claimPayment({ chargeId: 'ch1', amount: 600, paidOn: '2026-12-28', note: null })
    expect(ok.rpc).toHaveBeenLastCalledWith('claim_payment', { p_charge: 'ch1', p_amount: 600, p_paid_on: '2026-12-28', p_note: null })
    await ok.repo.decideClaim('k1', false)
    expect(ok.rpc).toHaveBeenLastCalledWith('decide_payment_claim', { p_claim: 'k1', p_confirm: false })

    const tooMuch = withRpc({ data: null, error: { message: 'Payment exceeds what is left on the charge', code: '23514' } })
    await expect(tooMuch.repo.claimPayment({ chargeId: 'ch1', amount: 1, paidOn: '2026-12-28', note: null })).rejects.toMatchObject({ code: 'paymentTooLarge' })
    await expect(tooMuch.repo.decideClaim('k1', true)).rejects.toMatchObject({ code: 'paymentTooLarge' })
  })

  it('reads the coach\'s claims and lets the client withdraw one', async () => {
    const claimRow = { id: 'k1', charge_id: 'ch1', client_id: 'c1', amount: '600.00', paid_on: '2026-12-28', note: null, status: 'pending' }
    const t = withTable({ data: [claimRow], error: null })
    await expect(t.repo.listClaims()).resolves.toEqual([
      { id: 'k1', chargeId: 'ch1', clientId: 'c1', amount: 600, paidOn: '2026-12-28', note: null, status: 'pending' },
    ])
    expect(t.from).toHaveBeenCalledWith('client_payment_claims')
    expect(t.b.eq).toHaveBeenCalledWith('trainer_id', 'test-user')
    await t.repo.withdrawClaim('k1')
    expect(t.b.delete).toHaveBeenCalled()
    expect(t.b.eq).toHaveBeenLastCalledWith('id', 'k1')
  })
})


describe('SupabasePaymentRepository long histories (P42.6)', () => {
  it('reads every page of payments, not only the first 1000 rows', async () => {
    const row = (i: number) => ({ id: `p${i}`, charge_id: 'ch', client_id: 'c1', amount: '10.00', paid_on: '2026-12-01', method: 'cash', note: null })
    const all = Array.from({ length: 1001 }, (_, i) => row(i))
    const { b, repo } = withTable({ data: [], error: null })
    const range = vi.fn((from: number, to: number) => Promise.resolve({ data: all.slice(from, to + 1), error: null }))
    b.range = range
    await expect(repo.listPayments()).resolves.toHaveLength(1001)
    expect(range.mock.calls).toEqual([[0, 999], [1000, 1999]])
    expect(b.order).toHaveBeenCalledWith('id')
  })
})
