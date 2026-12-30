import { DEFAULT_CURRENCY, DEFAULT_GRACE_DAYS, chargeStanding, sumMoney } from '@/domain/entities/ClientPayments'
import { DICTIONARIES } from '../i18n/dictionaries'
import { formatMoney } from '../i18n/format'
import type { Language } from '../i18n/languages'
import { chargeTitle, dayLabel, type PaymentData } from './clientPayments'

export interface ReminderInput {
  clientId: string
  /** The client's own name; null when unknown (never pass an email: it's used in the greeting) */
  clientName: string | null | undefined
  data: PaymentData
  today: string
  /** The language of the message, not of the app */
  language: Language
}

/**
 * The WhatsApp reminder for one client (P42.7): each overdue or due charge with what's left, and how
 * to pay the coach. Null when there's nothing to ask for; a charge the client says they paid is left
 * out, since it's the coach's turn to confirm it.
 */
export function paymentReminder({ clientId, clientName, data, today, language }: ReminderInput): string | null {
  const { settings } = data
  const t = DICTIONARIES[language].reminder
  const money = (amount: number) => formatMoney(amount, settings?.currency ?? DEFAULT_CURRENCY, language)

  const open = data.charges
    .filter((c) => c.clientId === clientId)
    .map((charge) => ({
      charge,
      standing: chargeStanding(charge, data.payments, today, settings?.graceDays ?? DEFAULT_GRACE_DAYS, data.claims ?? []),
    }))
    .filter(({ standing }) => standing.state === 'overdue' || standing.state === 'due')
    .sort((a, b) => a.charge.dueDate.localeCompare(b.charge.dueDate))
  if (open.length === 0) return null

  const lines = open.map(({ charge, standing }) => {
    const amount = standing.partly ? t.leftOf(money(standing.left), money(charge.amount)) : money(standing.left)
    const day = dayLabel(charge.dueDate, language)
    return t.line(chargeTitle(charge, language), amount, charge.dueDate < today ? t.wasDue(day) : t.due(day))
  })
  if (open.length > 1) lines.push(t.total(money(sumMoney(open.map(({ standing }) => standing.left)))))

  const details = [
    settings?.paymentAlias && t.alias(settings.paymentAlias),
    settings?.paymentHolder && t.holder(settings.paymentHolder),
    settings?.paymentInstructions,
  ].filter(Boolean)

  const firstName = clientName?.trim().split(/\s+/)[0] || null
  return [
    `${t.greeting(firstName)} ${t.intro(open.length)}\n${lines.join('\n')}`,
    details.length ? `${t.howToPay}\n${details.join('\n')}` : null,
    t.closing,
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Opens WhatsApp with the message ready; without a number, it asks which contact to send it to */
export const whatsAppShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
