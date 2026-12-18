/**
 * The support channel (P34.2): a WhatsApp number from VITE_SUPPORT_WHATSAPP, set in each host's build (Vercel settings, GitHub secret for Cloudflare) so it
 * stays out of the public repo. International format, digits only once cleaned ("+54 9 11 …" works).
 * Unset or too short: no link, and the UI shows a fallback line instead.
 */
export function supportWhatsAppNumber(raw: string | undefined = import.meta.env.VITE_SUPPORT_WHATSAPP): string | null {
  const digits = (raw ?? '').replace(/\D/g, '')
  return digits.length >= 8 ? digits : null
}

/** A wa.me link, optionally with a prefilled message. */
export function supportWhatsAppUrl(text?: string, raw: string | undefined = import.meta.env.VITE_SUPPORT_WHATSAPP): string | null {
  const number = supportWhatsAppNumber(raw)
  if (!number) return null
  return text ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : `https://wa.me/${number}`
}
