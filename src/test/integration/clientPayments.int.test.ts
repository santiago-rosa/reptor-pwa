import { describe, it, expect } from 'vitest'
import { attempt, createUser, linkByCode } from './harness'

/** P42.1: a coach's payment settings and client fees, private to the coach, set for current clients only. */
describe('payment settings and client fees (P42.1)', () => {
  it('a coach saves settings and a fee, and gets them back after a reload', async () => {
    const coach = await createUser('PayCoach', { trainer: true })
    const client = await createUser('PayClient')
    await linkByCode(coach, client)

    expect(await coach.uc.getPaymentSettings.execute()).toBeNull()
    const saved = await coach.uc.savePaymentSettings.execute({
      currency: 'ARS',
      paymentAlias: '  coach.pay.mp ',
      paymentHolder: 'Pay Coach',
      paymentInstructions: '',
      defaultFee: 40000,
      dueDay: 10,
      graceDays: 5,
    })
    expect(saved).toEqual({
      currency: 'ARS', paymentAlias: 'coach.pay.mp', paymentHolder: 'Pay Coach', paymentInstructions: null,
      defaultFee: 40000, dueDay: 10, graceDays: 5,
    })
    // Saving again updates the same row
    await coach.uc.savePaymentSettings.execute({ ...saved, defaultFee: 42500.5, dueDay: 5 })
    expect(await coach.uc.getPaymentSettings.execute()).toMatchObject({ defaultFee: 42500.5, dueDay: 5 })

    const fee = await coach.uc.setClientFee.execute({ clientId: client.id, amount: null, dueDay: 15, startMonth: '2026-12-01', paused: false })
    expect(fee).toEqual({ clientId: client.id, amount: null, dueDay: 15, startMonth: '2026-12-01', paused: false })
    await coach.uc.setClientFee.execute({ ...fee, amount: 38000, paused: true })
    expect(await coach.uc.getClientFees.execute()).toEqual([
      { clientId: client.id, amount: 38000, dueDay: 15, startMonth: '2026-12-01', paused: true },
    ])

    await coach.uc.removeClientFee.execute(client.id)
    expect(await coach.uc.getClientFees.execute()).toEqual([])
  })

  it('nobody else sees them, and a fee needs a current client', async () => {
    const coach = await createUser('PrivCoach', { trainer: true })
    const other = await createUser('PrivOtherCoach', { trainer: true })
    const client = await createUser('PrivClient')
    const stranger = await createUser('PrivStranger')
    const link = await linkByCode(coach, client)
    await linkByCode(other, client)

    await coach.uc.savePaymentSettings.execute({
      currency: 'USD', paymentAlias: null, paymentHolder: null, paymentInstructions: null, defaultFee: 100, dueDay: 1, graceDays: 0,
    })
    await coach.uc.setClientFee.execute({ clientId: client.id, amount: null, dueDay: null, startMonth: '2027-01-01', paused: false })

    for (const someone of [other, client, stranger]) {
      expect(await someone.uc.getPaymentSettings.execute()).toBeNull()
      expect(await someone.uc.getClientFees.execute()).toEqual([])
    }
    // Another coach of the same client can't touch the first coach's fee
    await other.uc.removeClientFee.execute(client.id)
    expect(await coach.uc.getClientFees.execute()).toHaveLength(1)

    expect((await attempt(() =>
      coach.uc.setClientFee.execute({ clientId: stranger.id, amount: 1, dueDay: null, startMonth: '2027-01-01', paused: false })
    ))?.message).toMatch(/row-level security/)
    expect((await attempt(() =>
      client.uc.setClientFee.execute({ clientId: client.id, amount: 1, dueDay: null, startMonth: '2027-01-01', paused: false })
    ))?.message).toMatch(/row-level security|violates check constraint/)

    // After the client leaves, the fee stays visible but can't change
    await coach.uc.archiveLink.execute(link.id)
    expect(await coach.uc.getClientFees.execute()).toHaveLength(1)
    expect((await attempt(() =>
      coach.uc.setClientFee.execute({ clientId: client.id, amount: 5, dueDay: null, startMonth: '2027-01-01', paused: false })
    ))?.message).toMatch(/row-level security/)
  })
})
