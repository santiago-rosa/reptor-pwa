import { useState } from 'react'
import type { TrainerClient } from '@/domain/entities/TrainerClient'
import { useTrainerClientsStore } from '../stores/trainerClientsStore'
import { inviteLinkFor } from '../utils/trainerFormat'
import { useErrorText, useT } from '../i18n/useT'

interface InviteClientModalProps {
  isOpen: boolean
  onClose: () => void
}

export function InviteClientModal({ isOpen, onClose }: InviteClientModalProps) {
  const t = useT()
  const errorOf = useErrorText()
  const inviteClient = useTrainerClientsStore((s) => s.inviteClient)
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [invite, setInvite] = useState<TrainerClient | null>(null)
  const [copied, setCopied] = useState(false)

  if (!isOpen) return null

  const close = () => {
    setEmail('')
    setError(null)
    setInvite(null)
    setCopied(false)
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      setInvite(await inviteClient(email))
    } catch (err) {
      setError(errorOf(err))
    } finally {
      setSubmitting(false)
    }
  }

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const link = invite ? inviteLinkFor(invite.inviteCode) : ''

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label={t.inviteModal.title}
    >
      <div
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-gray-800 bg-gray-900 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">{t.inviteModal.title}</h2>
          <button
            type="button"
            aria-label={t.inviteModal.close}
            onClick={close}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-800 hover:text-white transition"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!invite ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="invite-email" className="text-xs font-medium text-gray-300">
                {t.inviteModal.email} <span className="text-gray-500">({t.common.optional})</span>
              </label>
              <input
                id="invite-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.inviteModal.emailPlaceholder}
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
              <p className="text-[11px] text-gray-500">{t.inviteModal.emailHelp}</p>
            </div>
            {error && (
              <p role="alert" className="text-xs text-red-400">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? t.inviteModal.creating : t.inviteModal.create}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-gray-300">
              {invite.inviteEmail
                ? t.inviteModal.readyFor(invite.inviteEmail)
                : t.inviteModal.shareLink}
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-gray-700 bg-gray-950 px-3 py-2">
              <code data-testid="invite-link" className="min-w-0 flex-1 truncate text-xs text-blue-300">
                {link}
              </code>
              <button
                type="button"
                onClick={() => void copyLink(link)}
                className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
              >
                {copied ? t.clientCard.copied : t.inviteModal.copy}
              </button>
            </div>
            <p className="text-[11px] text-gray-500">{t.inviteModal.noEmails}</p>
            <button
              type="button"
              onClick={close}
              className="w-full rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              {t.common.done}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
