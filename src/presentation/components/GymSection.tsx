import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { OrganizationMembership } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../stores/organizationStore'
import { useErrorText, useT } from '../i18n/useT'
import { gymHome } from '../utils/modeMemory'

function GymRow({ membership }: { membership: OrganizationMembership }) {
  const t = useT()
  const errorOf = useErrorText()
  const leave = useOrganizationStore((s) => s.leave)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const { organization: gym, role } = membership

  const confirmLeave = async () => {
    setError(null)
    setBusy(true)
    try {
      await leave(gym.id)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{gym.name}</p>
          <p className="text-xs text-tertiary">{t.gym.roles[role]}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          {role !== 'member' && (
            <Link to={gymHome(gym.id)} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500">
              {t.gym.open}
            </Link>
          )}
          {role !== 'owner' && !confirming && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised"
            >
              {t.gym.leave}
            </button>
          )}
        </div>
      </div>
      {confirming && (
        <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-2">
          <p className="text-xs text-secondary">
            {t.gym.leaveConfirm(gym.name)} {role === 'coach' ? t.gym.leaveCoachNote : t.gym.leaveMemberNote}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-raised">
              {t.common.cancel}
            </button>
            <button type="button" onClick={() => void confirmLeave()} disabled={busy} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50">
              {t.gym.confirmLeave}
            </button>
          </div>
        </div>
      )}
      {error !== null && (
        <p role="alert" className="text-xs text-red-400">
          {errorOf(error)}
        </p>
      )}
    </div>
  )
}

/**
 * Profile → Gym (P36.1–P36.3): the gyms the user belongs to, with their role. Staff open the gym's
 * environment; coaches and members can leave. Hidden for everyone who isn't in a gym.
 */
export function GymSection() {
  const t = useT()
  const memberships = useOrganizationStore((s) => s.memberships)

  useEffect(() => {
    void useOrganizationStore.getState().fetch()
  }, [])

  if (!memberships?.length) return null

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{t.gym.sectionTitle}</h2>
      {memberships.map((m) => (
        <GymRow key={m.organization.id} membership={m} />
      ))}
    </section>
  )
}
