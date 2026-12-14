import { describe, it, expect, vi } from 'vitest'
import { SetCoachSubscription } from '../SetCoachSubscription'
import { paymentStanding, type CoachSubscription } from '../../entities/CoachSubscription'
import type { IAdminRepository } from '../../repositories/IAdminRepository'
import { AppError } from '../../errors'

const record = (over: Partial<CoachSubscription> = {}): CoachSubscription => ({
  coachId: 'k', plan: null, status: 'active', paidUntil: null, note: null, updatedAt: '2026-12-01T00:00:00Z', ...over,
})

describe('payment standing (P33.4)', () => {
  const today = '2026-12-14'
  it('no record is unpaid', () => expect(paymentStanding(undefined, today)).toBe('none'))
  it('past due and cancelled are expired whatever the date', () => {
    expect(paymentStanding(record({ status: 'past_due', paidUntil: '2027-01-01' }), today)).toBe('expired')
    expect(paymentStanding(record({ status: 'cancelled' }), today)).toBe('expired')
  })
  it('active or trial expire the day after paid-until', () => {
    expect(paymentStanding(record({ paidUntil: '2026-12-14' }), today)).toBe('ok')
    expect(paymentStanding(record({ paidUntil: '2026-12-13' }), today)).toBe('expired')
    expect(paymentStanding(record({ status: 'trial', paidUntil: '2026-12-01' }), today)).toBe('expired')
    expect(paymentStanding(record({ status: 'trial' }), today)).toBe('ok')
  })
})

describe('SetCoachSubscription (P33.4)', () => {
  const setup = () => {
    const setSubscription = vi.fn(async (input) => record(input))
    const repo = { setSubscription } as unknown as IAdminRepository
    return { setSubscription, uc: new SetCoachSubscription(repo) }
  }

  it('trims the plan and note, and stores blanks as null', async () => {
    const { setSubscription, uc } = setup()
    await uc.execute({ coachId: 'k', plan: '  Monthly ', status: 'active', paidUntil: '2026-12-31', note: '   ' })
    expect(setSubscription).toHaveBeenCalledWith({ coachId: 'k', plan: 'Monthly', status: 'active', paidUntil: '2026-12-31', note: null })
    await uc.execute({ coachId: 'k', plan: '', status: 'trial', paidUntil: '', note: null })
    expect(setSubscription).toHaveBeenLastCalledWith({ coachId: 'k', plan: null, status: 'trial', paidUntil: null, note: null })
  })

  it('refuses a plan or note that is too long, with a code the UI translates', async () => {
    const { setSubscription, uc } = setup()
    const plan = await uc.execute({ coachId: 'k', plan: 'x'.repeat(61), status: 'active', paidUntil: null, note: null }).catch((e) => e)
    expect(plan).toBeInstanceOf(AppError)
    expect(plan).toMatchObject({ code: 'paymentPlanTooLong', params: { max: 60 } })
    const note = await uc.execute({ coachId: 'k', plan: null, status: 'active', paidUntil: null, note: 'x'.repeat(501) }).catch((e) => e)
    expect(note).toMatchObject({ code: 'notesTooLong', params: { max: 500 } })
    expect(setSubscription).not.toHaveBeenCalled()
  })

  it('refuses an unknown status or a malformed date (programmer errors)', async () => {
    const { uc } = setup()
    await expect(uc.execute({ coachId: 'k', plan: null, status: 'paid' as never, paidUntil: null, note: null })).rejects.toThrow(/status/)
    await expect(uc.execute({ coachId: 'k', plan: null, status: 'active', paidUntil: '31/12/2026', note: null })).rejects.toThrow(/date/)
  })
})
