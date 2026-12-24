import { describe, it, expect, vi } from 'vitest'
import { createPaymentStore, type PaymentUseCases } from '../paymentStore'
import { DEFAULT_PAYMENT_SETTINGS, type ClientFee } from '@/domain/entities/ClientPayments'

const fee = (clientId: string, over: Partial<ClientFee> = {}): ClientFee => ({
  clientId, amount: null, dueDay: null, startMonth: '2026-12-01', paused: false, ...over,
})

const setup = (over: Partial<Record<keyof PaymentUseCases, { execute: ReturnType<typeof vi.fn> }>> = {}) => {
  const usecases = {
    getSettings: { execute: vi.fn().mockResolvedValue(DEFAULT_PAYMENT_SETTINGS) },
    saveSettings: { execute: vi.fn(async (input) => input) },
    getFees: { execute: vi.fn().mockResolvedValue([fee('c1'), fee('c2', { amount: 5 })]) },
    setFee: { execute: vi.fn(async (input) => input) },
    removeFee: { execute: vi.fn().mockResolvedValue(undefined) },
    ...over,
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
