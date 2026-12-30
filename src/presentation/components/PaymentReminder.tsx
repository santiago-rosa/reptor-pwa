import { useState } from 'react'
import { usePaymentStore } from '../stores/paymentStore'
import { useTrainerClientsStore } from '../stores/trainerClientsStore'
import { useToday } from '../hooks/useToday'
import { paymentReminder, whatsAppShareUrl } from '../utils/paymentReminder'
import { LANGUAGES, LANGUAGE_NAMES, type Language } from '../i18n/languages'
import { useLanguage, useT } from '../i18n/useT'

/**
 * The reminder for one client (P42.7): a preview of the message, its language, and a link that opens
 * WhatsApp with it. Reptor doesn't know the client's language or phone, so the coach picks both.
 */
export function PaymentReminder({ clientId, onDone }: { clientId: string; onDone: () => void }) {
  const t = useT()
  const appLanguage = useLanguage()
  const today = useToday()
  const [language, setLanguage] = useState<Language>(appLanguage)
  const settings = usePaymentStore((s) => s.settings)
  const fees = usePaymentStore((s) => s.fees)
  const charges = usePaymentStore((s) => s.charges)
  const payments = usePaymentStore((s) => s.payments)
  const claims = usePaymentStore((s) => s.claims)
  const clientName = useTrainerClientsStore((s) => s.clients.find((c) => c.clientId === clientId)?.clientName)
  const text = paymentReminder({ clientId, clientName, data: { settings, fees, charges, payments, claims }, today, language })
  if (!text) return null

  return (
    <div role="group" aria-label={t.remind.title} className="space-y-3 rounded-xl border border-line bg-canvas/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-fg">{t.remind.title}</p>
        <div role="radiogroup" aria-label={t.remind.language} className="flex gap-1 rounded-lg bg-raised p-0.5">
          {LANGUAGES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={language === option}
              onClick={() => setLanguage(option)}
              className={`rounded-md px-2 py-1 text-xs ${language === option ? 'bg-surface font-semibold text-fg' : 'text-muted hover:text-fg'}`}
            >
              {LANGUAGE_NAMES[option]}
            </button>
          ))}
        </div>
      </div>
      <p data-testid="reminder-text" lang={language} className="whitespace-pre-line break-words rounded-lg bg-surface px-3 py-2 text-xs text-secondary">
        {text}
      </p>
      <p className="text-xs text-muted">{settings?.paymentAlias || settings?.paymentInstructions ? t.remind.hint : t.remind.noDetails}</p>
      <div className="flex gap-2">
        <a
          href={whatsAppShareUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onDone}
          className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
        >
          {t.remind.open}
        </a>
        <button type="button" onClick={onDone} className="rounded-xl border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised">
          {t.common.cancel}
        </button>
      </div>
    </div>
  )
}
