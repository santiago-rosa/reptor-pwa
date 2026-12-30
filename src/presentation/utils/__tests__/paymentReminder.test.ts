import { describe, it, expect } from 'vitest'
import { DEFAULT_PAYMENT_SETTINGS, type ClientCharge } from '@/domain/entities/ClientPayments'
import type { PaymentData } from '../clientPayments'
import { paymentReminder, whatsAppShareUrl } from '../paymentReminder'

const today = '2026-12-28'
const monthly = (month: string, over: Partial<ClientCharge> = {}): ClientCharge => ({
  id: month, clientId: 'c', kind: 'monthly', month: `${month}-01`, description: null, amount: 40000, dueDate: `${month}-10`, ...over,
})
const data = (over: Partial<PaymentData> = {}): PaymentData => ({
  settings: { ...DEFAULT_PAYMENT_SETTINGS, paymentAlias: 'juan.mp', paymentHolder: 'Juan Coach', paymentInstructions: 'Cash is fine too' },
  fees: {}, charges: [monthly('2026-12')], payments: [], claims: [], ...over,
})
const build = (over: Partial<PaymentData> = {}, language: 'en' | 'es' = 'en', clientName: string | null = 'Ana Díaz') =>
  // Intl separates currency and amount with a no-break space
  paymentReminder({ clientId: 'c', clientName, data: data(over), today, language })?.replace(/\u00a0/g, ' ')

describe('paymentReminder (P42.7)', () => {
  it('writes the amount, the due date and how to pay, in English', () => {
    expect(build()).toBe(
      'Hi Ana! A quick reminder about your payment:\n• December 2026: ARS 40,000 (was due Dec 10, 2026)\n\n' +
        'How to pay:\nAlias, CBU or CVU: juan.mp\nAccount holder: Juan Coach\nCash is fine too\n\n' +
        "If you've already paid, let me know. Thanks!"
    )
  })

  it('and in Spanish', () => {
    expect(build({}, 'es')).toBe(
      '¡Hola, Ana! Te recuerdo tu pago:\n• Diciembre de 2026: 40.000 ARS (venció el 10 dic 2026)\n\n' +
        'Cómo pagar:\nAlias, CBU o CVU: juan.mp\nTitular: Juan Coach\nCash is fine too\n\nSi ya pagaste, avísame. ¡Gracias!'
    )
  })

  it('lists every open charge, oldest first, with what is left and the total', () => {
    const text = build({
      charges: [
        { ...monthly('2026-12'), id: 'x', kind: 'extra', month: null, description: 'Shirt', amount: 5000, dueDate: '2026-12-30' },
        monthly('2026-12'),
        monthly('2026-11'),
        monthly('2027-03'),
        monthly('2026-10', { clientId: 'other' }),
      ],
      payments: [{ id: 'p', chargeId: '2026-11', clientId: 'c', amount: 15000, paidOn: today, method: 'cash', note: null }],
    })!
    expect(text).toContain(
      'your payments:\n• November 2026: ARS 25,000 left of ARS 40,000 (was due Nov 10, 2026)\n' +
        '• December 2026: ARS 40,000 (was due Dec 10, 2026)\n• Shirt: ARS 5,000 (due Dec 30, 2026)\nTotal: ARS 70,000\n\n'
    )
    expect(text).not.toContain('2027')
  })

  it('leaves out a charge the client says they paid, and is null with nothing to ask for', () => {
    const claims = [{ id: 'k', chargeId: '2026-12', clientId: 'c', amount: 40000, paidOn: today, note: null, status: 'pending' as const }]
    expect(build({ claims })).toBeUndefined()
    expect(build({ claims: [{ ...claims[0]!, status: 'rejected' }] })).toContain('December')
    expect(build({ charges: [] })).toBeUndefined()
  })

  it('works without a name or payment details', () => {
    const text = build({ settings: null }, 'en', null)!
    expect(text).toMatch(/^Hi! /)
    expect(text).not.toContain('How to pay')
  })

  it('builds a link without a number, keeping line breaks and accents', () => {
    const url = whatsAppShareUrl('¡Hola!\n• a & b')
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(new URL(url).searchParams.get('text')).toBe('¡Hola!\n• a & b')
  })
})
