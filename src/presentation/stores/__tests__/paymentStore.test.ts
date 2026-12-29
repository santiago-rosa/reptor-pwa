import { describe, it, expect, vi } from 'vitest'
import { createPaymentStore, type PaymentUseCases } from '../paymentStore'
import { DEFAULT_PAYMENT_SETTINGS, type ClientCharge, type ClientFee, type ClientPayment } from '@/domain/entities/ClientPayments'

const fee = (clientId: string, over: Partial<ClientFee> = {}): ClientFee => ({
  clientId, amount: null, dueDay: null, startMonth: '2026-12-01', paused: false, ...over,
})

const charge = (id: string): ClientCharge => ({
  id, clientId: 'c1', kind: 'monthly', month: '2026-12-01', description: null, amount: 100, dueDate: '2026-12-10',
})
const pay = (id: string, chargeId = 'ch1'): ClientPayment => ({
  id, chargeId, clientId: 'c1', amount: 10, paidOn: '2026-12-05', method: 'cash', note: null,
})

const setup = (over: Partial<Record<keyof PaymentUseCases, { execute: ReturnType<typeof vi.fn> }>> = {}) => {
  const usecases = {
    getSettings: { execute: vi.fn().mockResolvedValue(DEFAULT_PAYMENT_SETTINGS) },
    saveSettings: { execute: vi.fn(async (input) => input) },
    getFees: { execute: vi.fn().mockResolvedValue([fee('c1'), fee('c2', { amount: 5 })]) },
    setFee: { execute: vi.fn(async (input) => input) },
    removeFee: { execute: vi.fn().mockResolvedValue(undefined) },
    loadCharges: { execute: vi.fn().mockResolvedValue({ charges: [charge('ch1')], payments: [pay('p1')] }) },
    recordPayment: { execute: vi.fn(async (input) => ({ ...pay('p2'), ...input })) },
    updatePayment: { execute: vi.fn(async (id, input) => ({ ...pay(id), ...input })) },
    deletePayment: { execute: vi.fn().mockResolvedValue(undefined) },
    deleteCharge: { execute: vi.fn().mockResolvedValue(undefined) },
    addExtraCharge: { execute: vi.fn(async (input) => ({ id: 'x1', kind: 'extra', month: null, ...input })) },
    decideClaim: { execute: vi.fn().mockResolvedValue(undefined) },
    ...over,
    today: () => '2026-12-24',
  }
  return { usecases, store: createPaymentStore(usecases as unknown as PaymentUseCases) }
}

describe('paymentStore (P42.1)', () => {
  it('loads the settings and the fees by client', async () => {
    const { store } = setup()
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ settings: DEFAULT_PAYMENT_SETTINGS, loaded: true, loading: false, error: null })
    expect(Object.keys(store.getState().fees)).toEqual(['c1', 'c2'])
  })

  it('loads charges and payments for the viewer\'s date (P42.2)', async () => {
    const { store, usecases } = setup()
    await store.getState().fetch()
    expect(usecases.loadCharges.execute).toHaveBeenCalledWith('2026-12-24')
    expect(store.getState().charges.map((c) => c.id)).toEqual(['ch1'])
    expect(store.getState().payments.map((p) => p.id)).toEqual(['p1'])
  })

  it('records, edits and removes payments, and removes a charge (P42.2)', async () => {
    const { store, usecases } = setup()
    await store.getState().fetch()
    await store.getState().recordPayment({ chargeId: 'ch1', amount: 20, paidOn: '2026-12-24', method: 'transfer', note: null }, 90)
    expect(usecases.recordPayment.execute).toHaveBeenCalledWith(expect.objectContaining({ amount: 20 }), 90)
    expect(store.getState().payments.map((p) => p.id)).toEqual(['p1', 'p2'])
    await store.getState().updatePayment('p1', { amount: 15, paidOn: '2026-12-05', method: 'cash', note: null }, 70)
    expect(store.getState().payments.find((p) => p.id === 'p1')?.amount).toBe(15)
    await store.getState().deletePayment('p2')
    expect(store.getState().payments.map((p) => p.id)).toEqual(['p1'])
    await store.getState().deleteCharge('ch1')
    expect(store.getState().charges).toEqual([])
  })

  it('adds an extra charge to the list (P42.4)', async () => {
    const { store, usecases } = setup()
    await store.getState().fetch()
    const before = store.getState().charges.length
    const input = { clientId: 'c1', description: 'Extra session', amount: 300, dueDate: '2026-12-31' }
    await store.getState().addExtraCharge(input)
    expect(usecases.addExtraCharge.execute).toHaveBeenCalledWith(input)
    expect(store.getState().charges).toHaveLength(before + 1)
    expect(store.getState().charges.at(-1)).toMatchObject({ id: 'x1', kind: 'extra', description: 'Extra session' })
  })

  it('loads claims, and reloads after a claim is decided (P42.5)', async () => {
    const claim = { id: 'k1', chargeId: 'ch1', clientId: 'c1', amount: 90, paidOn: '2026-12-20', note: null, status: 'pending' }
    const { store, usecases } = setup()
    usecases.loadCharges.execute
      .mockResolvedValueOnce({ charges: [charge('ch1')], payments: [], claims: [claim] })
      .mockResolvedValueOnce({ charges: [charge('ch1')], payments: [pay('p9')], claims: [] })
    await store.getState().fetch()
    expect(store.getState().claims).toEqual([claim])
    await store.getState().decideClaim('k1', true)
    expect(usecases.decideClaim.execute).toHaveBeenCalledWith('k1', true)
    expect(store.getState().claims).toEqual([])
    expect(store.getState().payments.map((p) => p.id)).toEqual(['p9'])
  })

  it('reloads charges after a fee is saved, keeping the fee if that fails (P42.2)', async () => {
    const { store, usecases } = setup()
    await store.getState().fetch()
    usecases.loadCharges.execute.mockRejectedValueOnce(new Error('offline'))
    await store.getState().setFee(fee('c3'))
    expect(store.getState().fees.c3).toBeTruthy()
    expect(usecases.loadCharges.execute).toHaveBeenCalledTimes(2)
  })

  it('keeps the error when loading fails', async () => {
    const { store } = setup({ getFees: { execute: vi.fn().mockRejectedValue(new Error('offline')) } })
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ loaded: false, loading: false, error: 'offline' })
  })

  it('saves settings and fees, and removes a fee', async () => {
    const { store } = setup()
    await store.getState().fetch()
    await store.getState().saveSettings({ ...DEFAULT_PAYMENT_SETTINGS, defaultFee: 100 })
    expect(store.getState().settings?.defaultFee).toBe(100)
    await store.getState().setFee(fee('c3', { amount: 9 }))
    expect(store.getState().fees.c3?.amount).toBe(9)
    await store.getState().removeFee('c1')
    expect(store.getState().fees.c1).toBeUndefined()
  })

  it('throws a refused save to the form and changes nothing', async () => {
    const { store } = setup({ setFee: { execute: vi.fn().mockRejectedValue(new Error('row-level security')) } })
    await store.getState().fetch()
    await expect(store.getState().setFee(fee('c9'))).rejects.toThrow('row-level security')
    expect(store.getState().fees.c9).toBeUndefined()
  })

  it('drops answers that arrive after a sign-out', async () => {
    let resolve: (v: unknown) => void = () => {}
    const { store } = setup({ getSettings: { execute: vi.fn(() => new Promise((r) => (resolve = r))) } })
    const pending = store.getState().fetch()
    store.getState().reset()
    resolve(DEFAULT_PAYMENT_SETTINGS)
    await pending
    expect(store.getState()).toMatchObject({ settings: null, fees: {}, loaded: false })
  })
})
