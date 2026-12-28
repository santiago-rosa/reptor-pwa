import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabasePaymentRepository, toClientFee, toPaymentSettings } from '../SupabasePaymentRepository'

/** A chainable query builder that resolves to `result` wherever the chain ends */
const builder = (result: { data: unknown; error: { message: string } | null }) => {
  const b: Record<string, ReturnType<typeof vi.fn>> & { then?: unknown } = {}
  for (const m of ['select', 'eq', 'upsert', 'delete', 'insert']) b[m] = vi.fn(() => b)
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
