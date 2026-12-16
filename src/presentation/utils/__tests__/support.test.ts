import { describe, it, expect } from 'vitest'
import { supportWhatsAppNumber, supportWhatsAppUrl } from '../support'

describe('support WhatsApp link (P34.2)', () => {
  it('keeps only the digits of an international number', () => {
    expect(supportWhatsAppNumber('+54 9 11 2345-6789')).toBe('5491123456789')
  })

  it('has no number when unset or too short', () => {
    expect(supportWhatsAppNumber('')).toBeNull()
    expect(supportWhatsAppNumber(undefined)).toBeNull()
    expect(supportWhatsAppNumber('12345')).toBeNull()
  })

  it('builds a wa.me link, with an encoded prefilled message', () => {
    expect(supportWhatsAppUrl(undefined, '+5491123456789')).toBe('https://wa.me/5491123456789')
    expect(supportWhatsAppUrl('¡Hola Reptor! ', '+5491123456789')).toBe(
      'https://wa.me/5491123456789?text=%C2%A1Hola%20Reptor!%20'
    )
    expect(supportWhatsAppUrl('Hi', '')).toBeNull()
  })
})
