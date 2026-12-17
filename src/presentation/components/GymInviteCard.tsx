import { useEffect, useState } from 'react'
import type { InviteRole, OrganizationInvite } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../stores/organizationStore'
import { formatDate } from '../i18n/format'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { gymJoinUrl } from '../utils/gymLinks'
import { isStaleChunkError, reloadOnceForStaleChunk } from '../utils/staleChunk'

const secondary = 'rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised disabled:opacity-50'
const primary = 'rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50'

/** The QR code is drawn on the device (no QR service ever sees the link); the library loads only here */
function QrCode({ url, alt, fileName }: { url: string; alt: string; fileName: string }) {
  const t = useT()
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void import('qrcode')
      .then(({ toString }) => toString(url, { type: 'svg', margin: 1, width: 240 }))
      .then((svg) => !cancelled && setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      // After a deploy an open page may ask for a code file that's gone: reload into the new version
      .catch((err: unknown) => {
        if (isStaleChunkError(err)) reloadOnceForStaleChunk()
      })
    return () => {
      cancelled = true
    }
  }, [url])

  if (!src) return null
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-white p-3">
      <img src={src} alt={alt} width={200} height={200} />
      <a href={src} download={fileName} className="text-xs font-semibold text-blue-600 hover:underline">
        {t.gymManage.downloadQr}
      </a>
    </div>
  )
}

/** A gym's coach or member link (P36.2): copy, QR code, replace, turn off. Owner only. */
export function GymInviteCard({ orgId, role, invite, gymName }: { orgId: string; role: InviteRole; invite: OrganizationInvite | undefined; gymName: string }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const createInvite = useOrganizationStore((s) => s.createInvite)
  const revokeInvite = useOrganizationStore((s) => s.revokeInvite)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [copied, setCopied] = useState(false)
  const m = t.gymManage
  const url = invite ? gymJoinUrl(invite.code) : null
  const roleLabel = role === 'coach' ? t.gym.roles.coach : t.gym.roles.member

  const run = async (action: () => Promise<void>) => {
    setError(null)
    setBusy(true)
    try {
      await action()
      setConfirmReplace(false)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: the link is on screen to copy by hand
    }
  }

  return (
    <div data-testid={`gym-invite-${role}`} className="space-y-3 rounded-xl border border-line p-3">
      <div>
        <p className="text-sm font-semibold text-fg">{role === 'coach' ? m.coachLink : m.memberLink}</p>
        <p className="text-xs text-muted">{role === 'coach' ? m.coachLinkHint : m.memberLinkHint}</p>
      </div>
      {invite && url ? (
        <>
          <p className="break-all rounded-lg bg-canvas px-2 py-1.5 font-mono text-xs text-secondary">{url}</p>
          {invite.expiresAt && <p className="text-xs text-tertiary">{m.expires(formatDate(invite.expiresAt, language))}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copy()} className={primary}>
              {copied ? m.copied : m.copy}
            </button>
            <button type="button" onClick={() => setShowQr((v) => !v)} className={secondary}>
              {showQr ? m.hideQr : m.showQr}
            </button>
            <button type="button" onClick={() => setConfirmReplace(true)} disabled={busy} className={secondary}>
              {m.replace}
            </button>
            <button type="button" onClick={() => void run(() => revokeInvite(orgId, invite.id))} disabled={busy} className={secondary}>
              {m.turnOff}
            </button>
          </div>
          {confirmReplace && (
            <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2">
              <p className="text-xs text-secondary">{m.replaceConfirm}</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setConfirmReplace(false)} className={secondary}>
                  {t.common.cancel}
                </button>
                <button type="button" onClick={() => void run(() => createInvite(orgId, role))} disabled={busy} className={primary}>
                  {m.replace}
                </button>
              </div>
            </div>
          )}
          {showQr && <QrCode url={url} alt={m.qrAlt(roleLabel)} fileName={`${gymName}-${roleLabel}-qr.svg`} />}
        </>
      ) : (
        <button type="button" onClick={() => void run(() => createInvite(orgId, role))} disabled={busy} className={primary}>
          {m.create}
        </button>
      )}
      {error !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(error)}
        </p>
      )}
    </div>
  )
}
