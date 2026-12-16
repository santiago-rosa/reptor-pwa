import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useT } from '../i18n/useT'
import type { LegalSection } from '../i18n/messages/legal'
import { supportWhatsAppUrl } from '../utils/support'
import logo from '../../assets/logo.svg'

function Sections({ sections }: { sections: LegalSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <h3 className="text-base font-semibold text-fg">{section.title}</h3>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="text-sm leading-relaxed text-secondary">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </>
  )
}

/**
 * `/privacy` and `/terms` (P34.2): one public page, readable signed out, in the visitor's language.
 * `/terms` opens the same page scrolled to the terms. Contact goes to the WhatsApp support number.
 */
export function LegalPage({ focus = 'privacy' }: { focus?: 'privacy' | 'terms' }) {
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const whatsApp = supportWhatsAppUrl(t.legal.whatsAppGreeting)

  useEffect(() => {
    if (focus === 'terms') document.getElementById('terms')?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [focus])

  // Opened straight from a link there's no history: go to the app (sign-in if signed out)
  const goBack = () => (location.key === 'default' ? navigate('/') : navigate(-1))

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <div className="mx-auto max-w-2xl space-y-8 px-4 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <header className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goBack}
              aria-label={t.common.back}
              className="-ml-1 rounded-lg p-1 text-muted hover:bg-raised hover:text-fg"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <img src={logo} alt="" className="h-7 w-7" />
            <h1 className="text-xl font-bold tracking-tight">{t.legal.pageTitle}</h1>
          </div>
          <p className="text-sm leading-relaxed text-secondary">{t.legal.intro}</p>
          <p className="text-xs text-muted">{t.legal.lastUpdated}</p>
        </header>

        <div id="privacy" className="space-y-5">
          <h2 className="text-lg font-bold">{t.legal.privacyTitle}</h2>
          <Sections sections={t.legal.privacy} />
        </div>

        <div id="terms" className="space-y-5 border-t border-line pt-8">
          <h2 className="text-lg font-bold">{t.legal.termsTitle}</h2>
          <Sections sections={t.legal.terms} />
        </div>

        <div id="contact" className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-lg font-bold">{t.legal.contactTitle}</h2>
          <p className="text-sm text-secondary">{t.legal.contactBody}</p>
          {whatsApp ? (
            <a
              href={whatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-xl bg-green-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-green-700"
            >
              {t.legal.contactWhatsApp}
            </a>
          ) : (
            <p className="text-sm text-muted">{t.legal.contactFallback}</p>
          )}
        </div>
      </div>
    </div>
  )
}
