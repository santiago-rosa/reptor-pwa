import { useEffect, useState } from 'react'
import type { AdminCoachProfile } from '@/domain/entities/AdminCoachDetail'
import { useAdminStore } from '../stores/adminStore'
import { useErrorText, useT } from '../i18n/useT'

type Pending = 'revoke' | 'block' | null

/**
 * Account actions on the admin's coach page (P33.5): revoke or restore Trainer Mode, block or
 * unblock the account. Revoking and blocking ask first, with what happens spelled out; undoing
 * them is one tap. The database enforces both (RLS and Supabase Auth's ban).
 */
export function AdminAccountActions({ coach }: { coach: AdminCoachProfile }) {
  const t = useT()
  const errorOf = useErrorText()
  const setTrainerMode = useAdminStore((s) => s.setTrainerMode)
  const setAccountBlocked = useAdminStore((s) => s.setAccountBlocked)
  const setGymCreator = useAdminStore((s) => s.setGymCreator)
  const gymEntry = useAdminStore((s) => s.gymStatus)
  const gym = gymEntry?.userId === coach.id ? gymEntry.status : null
  const [confirming, setConfirming] = useState<Pending>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const a = t.admin.account

  useEffect(() => {
    void useAdminStore.getState().fetchGymStatus(coach.id)
  }, [coach.id])

  const run = async (action: () => Promise<void>) => {
    setError(null)
    setBusy(true)
    try {
      await action()
      setConfirming(null)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const secondary =
    'rounded-lg border border-line-strong px-3 py-1.5 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50'
  const danger =
    'rounded-lg border border-red-500/40 px-3 py-1.5 text-sm font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50'

  const confirmBox = (explain: string, confirmLabel: string, onConfirm: () => Promise<void>) => (
    <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
      <p className="text-sm text-secondary">{explain}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setConfirming(null)} disabled={busy} className={secondary}>
          {t.common.cancel}
        </button>
        <button
          type="button"
          onClick={() => void run(onConfirm)}
          disabled={busy}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  )

  return (
    <section aria-labelledby="admin-account-title" className="space-y-4 rounded-2xl border border-line bg-surface p-4">
      <h2 id="admin-account-title" className="text-lg font-semibold text-fg">
        {a.title}
      </h2>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-tertiary">{coach.isTrainer ? a.trainerOn : a.trainerOff}</p>
          {coach.isTrainer ? (
            confirming !== 'revoke' && (
              <button type="button" onClick={() => setConfirming('revoke')} disabled={busy} className={danger}>
                {a.revoke}
              </button>
            )
          ) : (
            <button type="button" onClick={() => void run(() => setTrainerMode(coach.id, true))} disabled={busy} className={secondary}>
              {a.restore}
            </button>
          )}
        </div>
        {confirming === 'revoke' && confirmBox(a.revokeExplain, a.confirmRevoke, () => setTrainerMode(coach.id, false))}
      </div>

      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-tertiary">{coach.isAdmin ? a.adminNote : coach.blocked ? a.isBlocked : a.notBlocked}</p>
          {coach.blocked ? (
            <button type="button" onClick={() => void run(() => setAccountBlocked(coach.id, false))} disabled={busy} className={secondary}>
              {a.unblock}
            </button>
          ) : (
            !coach.isAdmin &&
            confirming !== 'block' && (
              <button type="button" onClick={() => setConfirming('block')} disabled={busy} className={danger}>
                {a.block}
              </button>
            )
          )}
        </div>
        {confirming === 'block' && confirmBox(a.blockExplain, a.confirmBlock, () => setAccountBlocked(coach.id, true))}
      </div>

      {gym && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm text-tertiary">
            {gym.canCreate ? t.gymAdmin.canCreate : t.gymAdmin.cannotCreate}
            {gym.ownedOrgName && ` ${t.gymAdmin.owns(gym.ownedOrgName)}`}
          </p>
          <button
            type="button"
            onClick={() => void run(() => setGymCreator(coach.id, !gym.canCreate))}
            disabled={busy}
            className={secondary}
          >
            {gym.canCreate ? t.gymAdmin.remove : t.gymAdmin.allow}
          </button>
        </div>
      )}

      {error !== null && (
        <p role="alert" className="text-sm text-red-400">
          {errorOf(error)}
        </p>
      )}
    </section>
  )
}
