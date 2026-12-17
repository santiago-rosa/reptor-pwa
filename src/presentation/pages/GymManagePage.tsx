import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { InviteRole, OrganizationInvite, OrganizationPerson } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../stores/organizationStore'
import { formatDate } from '../i18n/format'
import { useErrorText, useLanguage, useT } from '../i18n/useT'
import { gymJoinUrl } from '../utils/gymLinks'

const secondary = 'rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised disabled:opacity-50'
const primary = 'rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50'
const danger = 'rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50'

/** The QR code is drawn on the device (no QR service ever sees the link); the library loads only here */
function QrCode({ url, alt, fileName }: { url: string; alt: string; fileName: string }) {
  const t = useT()
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void import('qrcode')
      .then(({ toString }) => toString(url, { type: 'svg', margin: 1, width: 240 }))
      .then((svg) => !cancelled && setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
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

function InviteCard({ orgId, role, invite, gymName }: { orgId: string; role: InviteRole; invite: OrganizationInvite | undefined; gymName: string }) {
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

function PersonRow({ orgId, person }: { orgId: string; person: OrganizationPerson }) {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const removePerson = useOrganizationStore((s) => s.removePerson)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const name = person.fullName?.trim() || person.email
  const m = t.gymManage

  const remove = async () => {
    setError(null)
    setBusy(true)
    try {
      await removePerson(orgId, person.userId)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <li data-testid="gym-person" className="space-y-2 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-fg">{name}</p>
          <p className="truncate text-xs text-muted">
            {person.fullName?.trim() ? `${person.email} · ` : ''}
            {m.joined(formatDate(person.joinedAt, language))}
          </p>
        </div>
        {person.role !== 'owner' && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={secondary}>
            {m.remove}
          </button>
        )}
      </div>
      {confirming && (
        <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-2">
          <p className="text-xs text-secondary">{m.removeConfirm(name)}</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={secondary}>
              {t.common.cancel}
            </button>
            <button type="button" onClick={() => void remove()} disabled={busy} className={danger}>
              {m.confirmRemove}
            </button>
          </div>
        </div>
      )}
      {error !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(error)}
        </p>
      )}
    </li>
  )
}

/**
 * `/gyms/:orgId` (P36.2): the owner's management page, reached from Profile → Gym. Invite links
 * (copy, QR code, replace, turn off) and the gym's people (remove). P36.3 moves it into the gym
 * environment. The database refuses all of it to anyone but the owner.
 */
export function GymManagePage() {
  const { orgId = '' } = useParams()
  const t = useT()
  const errorOf = useErrorText()
  const memberships = useOrganizationStore((s) => s.memberships)
  const management = useOrganizationStore((s) => s.management)
  const managementError = useOrganizationStore((s) => s.managementError)
  const membership = memberships?.find((mb) => mb.organization.id === orgId)
  const isOwner = membership?.role === 'owner'
  const m = t.gymManage

  useEffect(() => {
    const store = useOrganizationStore.getState()
    if (!store.memberships) void store.fetch()
  }, [])
  useEffect(() => {
    if (isOwner) void useOrganizationStore.getState().fetchManagement(orgId)
  }, [isOwner, orgId])

  const back = (
    <Link to="/profile" className="text-sm text-muted hover:text-fg">
      ← {m.back}
    </Link>
  )

  if (memberships && !isOwner) {
    return (
      <div className="space-y-4">
        {back}
        <p className="rounded-2xl border border-line bg-surface px-4 py-8 text-center text-sm text-muted">{m.notOwner}</p>
      </div>
    )
  }

  const data = management?.orgId === orgId ? management : null
  if (!membership || !data) {
    return (
      <div className="space-y-4">
        {back}
        {managementError ? (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {errorOf(managementError)}
          </div>
        ) : (
          <div className="flex justify-center py-12" aria-label={t.shell.loading}>
            <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          </div>
        )}
      </div>
    )
  }

  const gymName = membership.organization.name
  const coaches = data.people.filter((p) => p.role !== 'member')
  const members = data.people.filter((p) => p.role === 'member')

  return (
    <div className="space-y-4 pb-8">
      {back}
      <header>
        <h1 className="text-xl font-bold tracking-tight text-fg">{gymName}</h1>
        <p className="text-sm text-muted">{t.gym.roles.owner}</p>
      </header>

      <section aria-labelledby="gym-links" className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div>
          <h2 id="gym-links" className="text-xs font-semibold uppercase tracking-wider text-muted">
            {m.linksTitle}
          </h2>
          <p className="mt-1 text-xs text-muted">{m.linksBody}</p>
        </div>
        {(['coach', 'member'] as const).map((role) => (
          <InviteCard key={role} orgId={orgId} role={role} gymName={gymName} invite={data.invites.find((i) => i.role === role)} />
        ))}
      </section>

      <section aria-labelledby="gym-people" className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <h2 id="gym-people" className="text-xs font-semibold uppercase tracking-wider text-muted">
          {m.peopleTitle}
        </h2>
        <div>
          <h3 className="text-sm font-semibold text-fg">{m.coaches}</h3>
          {coaches.length <= 1 && <p className="pt-2 text-xs text-muted">{m.noCoaches}</p>}
          <ul className="divide-y divide-line">
            {coaches.map((p) => (
              <PersonRow key={p.userId} orgId={orgId} person={p} />
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-fg">{m.members}</h3>
          {members.length === 0 && <p className="pt-2 text-xs text-muted">{m.noMembers}</p>}
          <ul className="divide-y divide-line">
            {members.map((p) => (
              <PersonRow key={p.userId} orgId={orgId} person={p} />
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
