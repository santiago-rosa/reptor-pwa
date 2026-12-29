import { describe, it, expect, vi } from 'vitest'
import { createMyPaymentsStore, type MyPaymentsUseCases } from '../myPaymentsStore'
import type { MyCharges } from '@/domain/entities/ClientPayments'

const data: MyCharges = {
  charges: [{ id: 'ch1', coachId: 'k1', kind: 'monthly', month: '2026-12-01', description: null, amount: 1000, dueDate: '2026-12-10', paid: 0, claim: null }],
  coaches: [{ coachId: 'k1', coachName: 'Coach K', currency: 'ARS', paymentAlias: 'k.mp', paymentHolder: null, paymentInstructions: null, graceDays: 5 }],
}

const setup = () => {
  const usecases = {
    load: { execute: vi.fn().mockResolvedValue(data) },
    claim: { execute: vi.fn().mockResolvedValue(undefined) },
    withdraw: { execute: vi.fn().mockResolvedValue(undefined) },
    today: () => '2026-12-28',
  }
  return { usecases, store: createMyPaymentsStore(usecases as unknown as MyPaymentsUseCases) }
}

describe('myPaymentsStore (P42.5)', () => {
  it('loads the client\'s charges for their local date', async () => {
    const { store, usecases } = setup()
    await store.getState().fetch()
    expect(usecases.load.execute).toHaveBeenCalledWith('2026-12-28')
    expect(store.getState()).toMatchObject({ charges: data.charges, coaches: data.coaches, loaded: true, error: null })
  })

  it('keeps an error instead of throwing', async () => {
    const { store, usecases } = setup()
    usecases.load.execute.mockRejectedValueOnce(new Error('offline'))
    await store.getState().fetch()
    expect(store.getState()).toMatchObject({ loaded: false, error: 'offline' })
  })

  it('claims and withdraws, reloading each time; a failed claim throws', async () => {
    const { store, usecases } = setup()
    const input = { chargeId: 'ch1', amount: 1000, paidOn: '2026-12-28', note: null }
    await store.getState().claim(input, 1000)
    expect(usecases.claim.execute).toHaveBeenCalledWith(input, 1000)
    await store.getState().withdraw('kl')
    expect(usecases.withdraw.execute).toHaveBeenCalledWith('kl')
    expect(usecases.load.execute).toHaveBeenCalledTimes(2)
    usecases.claim.execute.mockRejectedValueOnce(new Error('no'))
    await expect(store.getState().claim(input)).rejects.toThrow('no')
  })

  it('drops answers that arrive after a sign-out', async () => {
    const { store, usecases } = setup()
    let resolve: (v: MyCharges) => void = () => undefined
    usecases.load.execute.mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const pending = store.getState().fetch()
    store.getState().reset()
    resolve(data)
    await pending
    expect(store.getState()).toMatchObject({ charges: [], loaded: false })
  })
})
