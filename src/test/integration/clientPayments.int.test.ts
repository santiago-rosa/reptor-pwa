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

/** P42.2: monthly charges are created once per month; payments add up to at most the charge. */
describe('monthly charges and payments (P42.2)', () => {
  const months = () => {
    const now = new Date()
    const at = (back: number) => {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
    }
    return { m0: at(0), m1: at(1), m2: at(2) }
  }
  const today = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  it('charges each month once from the start month, and records partial payments up to the charge', async () => {
    const coach = await createUser('ChargeCoach', { trainer: true })
    const client = await createUser('ChargeClient')
    await linkByCode(coach, client)
    const { m0, m1, m2 } = months()
    await coach.uc.savePaymentSettings.execute({
      currency: 'ARS', paymentAlias: null, paymentHolder: null, paymentInstructions: null, defaultFee: 40000, dueDay: 28, graceDays: 5,
    })
    await coach.uc.setClientFee.execute({ clientId: client.id, amount: null, dueDay: null, startMonth: m2, paused: false })

    const first = await coach.uc.loadClientCharges.execute(today())
    expect(first.charges.map((c) => [c.month, c.amount, c.dueDate]).sort()).toEqual([
      [m2, 40000, m2.replace(/01$/, '28')],
      [m1, 40000, m1.replace(/01$/, '28')],
      [m0, 40000, m0.replace(/01$/, '28')],
    ])
    // However often it runs
    expect((await coach.uc.loadClientCharges.execute(today())).charges).toHaveLength(3)

    const oldest = first.charges.find((c) => c.month === m2)!
    const part = await coach.uc.recordClientPayment.execute(
      { chargeId: oldest.id, amount: 15000, paidOn: today(), method: 'transfer', note: '  first half ' }, 40000
    )
    expect(part).toMatchObject({ chargeId: oldest.id, clientId: client.id, amount: 15000, method: 'transfer', note: 'first half' })
    await coach.uc.recordClientPayment.execute({ chargeId: oldest.id, amount: 25000, paidOn: today(), method: 'cash', note: null })
    // The database refuses an overpayment even when the app doesn't know what's left
    const over = await attempt(() =>
      coach.uc.recordClientPayment.execute({ chargeId: oldest.id, amount: 1, paidOn: today(), method: 'cash', note: null })
    )
    expect(over).toMatchObject({ code: 'paymentTooLarge' })

    const edited = await coach.uc.updateClientPayment.execute(part.id, { amount: 10000, paidOn: today(), method: 'mercado_pago', note: null })
    expect(edited).toMatchObject({ amount: 10000, method: 'mercado_pago', note: null })
    expect((await coach.uc.loadClientCharges.execute(today())).payments).toHaveLength(2)

    expect(await attempt(() => coach.uc.deleteClientCharge.execute(oldest.id))).toMatchObject({ code: 'chargeHasPayments' })
    await coach.uc.deleteClientPayment.execute(part.id)

    // An unpaid charge can be removed, and isn't created again
    const middle = first.charges.find((c) => c.month === m1)!
    await coach.uc.deleteClientCharge.execute(middle.id)
    expect((await coach.uc.loadClientCharges.execute(today())).charges.map((c) => c.month).sort()).toEqual([m2, m0].sort())
  })

  it('nobody else sees or pays into a coach\'s charges, and a client who left gets no new ones', async () => {
    const coach = await createUser('ChargePrivCoach', { trainer: true })
    const other = await createUser('ChargePrivOther', { trainer: true })
    const client = await createUser('ChargePrivClient')
    const link = await linkByCode(coach, client)
    await linkByCode(other, client)
    const { m0 } = months()
    await coach.uc.setClientFee.execute({ clientId: client.id, amount: 100, dueDay: 28, startMonth: m0, paused: false })
    const [charge] = (await coach.uc.loadClientCharges.execute(today())).charges
    expect(charge).toBeTruthy()

    for (const someone of [other, client]) {
      expect(await someone.uc.loadClientCharges.execute(today())).toEqual({ charges: [], payments: [], claims: [] })
    }
    expect((await attempt(() =>
      other.uc.recordClientPayment.execute({ chargeId: charge!.id, amount: 1, paidOn: today(), method: 'cash', note: null })
    ))?.message).toMatch(/row-level security/)
    await other.uc.deleteClientCharge.execute(charge!.id)
    expect((await coach.uc.loadClientCharges.execute(today())).charges).toHaveLength(1)

    // After the client leaves, the coach can still mark the charge paid
    await coach.uc.archiveLink.execute(link.id)
    await coach.uc.recordClientPayment.execute({ chargeId: charge!.id, amount: 100, paidOn: today(), method: 'transfer', note: null })
    expect((await coach.uc.loadClientCharges.execute(today())).payments).toHaveLength(1)
  })
})

/** P42.4: a coach adds a one-off charge to a current client; it's paid and removed like a month. */
describe('extra charges (P42.4)', () => {
  const today = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  it('adds an extra charge for a client with no fee, pays it in parts, and removes it only while unpaid', async () => {
    const coach = await createUser('ExtraCoach', { trainer: true })
    const client = await createUser('ExtraClient')
    await linkByCode(coach, client)

    const extra = await coach.uc.addExtraCharge.execute({ clientId: client.id, description: ' Extra session ', amount: 300, dueDate: today() })
    expect(extra).toMatchObject({ clientId: client.id, kind: 'extra', month: null, description: 'Extra session', amount: 300, dueDate: today() })
    const spare = await coach.uc.addExtraCharge.execute({ clientId: client.id, description: 'Shirt', amount: 50, dueDate: today() })

    // Loading creates no monthly charges (no fee) and keeps both extras
    expect((await coach.uc.loadClientCharges.execute(today())).charges.map((c) => c.id).sort()).toEqual([extra.id, spare.id].sort())

    await coach.uc.recordClientPayment.execute({ chargeId: extra.id, amount: 100, paidOn: today(), method: 'cash', note: null })
    expect(await attempt(() =>
      coach.uc.recordClientPayment.execute({ chargeId: extra.id, amount: 201, paidOn: today(), method: 'cash', note: null })
    )).toMatchObject({ code: 'paymentTooLarge' })
    expect(await attempt(() => coach.uc.deleteClientCharge.execute(extra.id))).toMatchObject({ code: 'chargeHasPayments' })

    await coach.uc.deleteClientCharge.execute(spare.id)
    expect((await coach.uc.loadClientCharges.execute(today())).charges.map((c) => c.id)).toEqual([extra.id])
  })

  it('only for the coach\'s current clients, and nobody else sees it', async () => {
    const coach = await createUser('ExtraPrivCoach', { trainer: true })
    const other = await createUser('ExtraPrivOther', { trainer: true })
    const client = await createUser('ExtraPrivClient')
    const link = await linkByCode(coach, client)
    const input = { clientId: client.id, description: 'Extra session', amount: 300, dueDate: today() }

    expect((await attempt(() => other.uc.addExtraCharge.execute(input)))?.message).toMatch(/row-level security/)
    await coach.uc.addExtraCharge.execute(input)
    for (const someone of [other, client]) {
      expect((await someone.uc.loadClientCharges.execute(today())).charges).toEqual([])
    }

    await coach.uc.archiveLink.execute(link.id)
    expect((await attempt(() => coach.uc.addExtraCharge.execute(input)))?.message).toMatch(/row-level security/)
  })
})

/** P42.5: the client sees what they owe and how to pay, says "I paid", and the coach decides. */
describe('the client\'s "Pay now" and "I paid" (P42.5)', () => {
  const today = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const thisMonth = () => `${today().slice(0, 7)}-01`

  it('the client\'s view creates their charge; a claim is rejected, claimed again and confirmed', async () => {
    const coach = await createUser('ClaimCoach', { trainer: true })
    const client = await createUser('ClaimClient')
    await linkByCode(coach, client)
    await coach.uc.savePaymentSettings.execute({
      currency: 'ARS', paymentAlias: 'claim.coach.mp', paymentHolder: 'Claim Coach', paymentInstructions: '',
      defaultFee: 1000, dueDay: 28, graceDays: 5,
    })
    await coach.uc.setClientFee.execute({ clientId: client.id, amount: null, dueDay: null, startMonth: thisMonth(), paused: false })

    // The coach hasn't opened payments: the client's view creates the month
    const mine = await client.uc.loadMyCharges.execute(today())
    expect(mine.coaches).toEqual([expect.objectContaining({ coachId: coach.id, paymentAlias: 'claim.coach.mp', currency: 'ARS', graceDays: 5 })])
    expect(mine.charges).toEqual([expect.objectContaining({ coachId: coach.id, amount: 1000, paid: 0, claim: null })])
    const chargeId = mine.charges[0]!.id

    expect(await attempt(() => client.uc.claimPayment.execute({ chargeId, amount: 1001, paidOn: today(), note: null })))
      .toMatchObject({ code: 'paymentTooLarge' })
    await client.uc.claimPayment.execute({ chargeId, amount: 1000, paidOn: today(), note: ' Sent ' })
    const [claim] = (await coach.uc.loadClientCharges.execute(today())).claims
    expect(claim).toMatchObject({ chargeId, clientId: client.id, amount: 1000, note: 'Sent', status: 'pending' })

    await coach.uc.decidePaymentClaim.execute(claim!.id, false)
    expect((await client.uc.loadMyCharges.execute(today())).charges[0]!.claim).toMatchObject({ status: 'rejected' })

    await client.uc.claimPayment.execute({ chargeId, amount: 600, paidOn: today(), note: null })
    const again = (await coach.uc.loadClientCharges.execute(today())).claims[0]!
    await coach.uc.decidePaymentClaim.execute(again.id, true)
    const after = await coach.uc.loadClientCharges.execute(today())
    expect(after.claims).toEqual([])
    expect(after.payments).toEqual([expect.objectContaining({ chargeId, amount: 600, method: 'transfer' })])
    expect((await client.uc.loadMyCharges.execute(today())).charges[0]).toMatchObject({ paid: 600, claim: null })

    // Withdrawing a claim, then the coach records the rest: the charge leaves the client's view
    await client.uc.claimPayment.execute({ chargeId, amount: 400, paidOn: today(), note: null })
    const pending = (await client.uc.loadMyCharges.execute(today())).charges[0]!.claim!
    await client.uc.withdrawPaymentClaim.execute(pending.id)
    expect((await client.uc.loadMyCharges.execute(today())).charges[0]!.claim).toBeNull()
    await coach.uc.recordClientPayment.execute({ chargeId, amount: 400, paidOn: today(), method: 'cash', note: null })
    expect((await client.uc.loadMyCharges.execute(today())).charges).toEqual([])
  })

  it('nobody else sees or decides a client\'s claim', async () => {
    const coach = await createUser('ClaimPrivCoach', { trainer: true })
    const other = await createUser('ClaimPrivOther', { trainer: true })
    const client = await createUser('ClaimPrivClient')
    const stranger = await createUser('ClaimPrivStranger')
    await linkByCode(coach, client)
    await linkByCode(other, client)
    const charge = await coach.uc.addExtraCharge.execute({ clientId: client.id, description: 'Session', amount: 300, dueDate: today() })

    // Another client can't claim on it
    expect(await attempt(() => stranger.uc.claimPayment.execute({ chargeId: charge.id, amount: 1, paidOn: today(), note: null }))).toBeTruthy()
    await client.uc.claimPayment.execute({ chargeId: charge.id, amount: 300, paidOn: today(), note: null })
    const claimId = (await client.uc.loadMyCharges.execute(today())).charges[0]!.claim!.id

    expect((await other.uc.loadClientCharges.execute(today())).claims).toEqual([])
    expect((await stranger.uc.loadMyCharges.execute(today())).charges).toEqual([])
    expect(await attempt(() => other.uc.decidePaymentClaim.execute(claimId, true))).toBeTruthy()
    expect(await attempt(() => client.uc.decidePaymentClaim.execute(claimId, true))).toBeTruthy()
    expect((await coach.uc.loadClientCharges.execute(today())).payments).toEqual([])
  })
})

