import { useEffect, useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useTrainerConnectionsStore } from '../stores/trainerConnectionsStore'
import { useRoutineStore } from '../stores/routineStore'
import { usePlanStore } from '../stores/planStore'
import { TrainerAccessNote } from './TrainerAccessNote'
import { trainerLabel } from '../utils/trainerFormat'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

/** Invites sent to the user's email, shown at the top of the routines page. */
export function PendingTrainerInvites() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const invites = useTrainerConnectionsStore((s) => s.pendingInvites)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (userId && navigator.onLine) {
      void useTrainerConnectionsStore.getState().fetchConnections()
    }
  }, [userId])

  if (invites.length === 0) return null

  const respond = async (inviteId: string, accept: boolean) => {
    setBusyId(inviteId)
    setError(null)
    try {
      const store = useTrainerConnectionsStore.getState()
      if (accept) {
        await store.acceptInvite(inviteId)
        // Re-linking a former coach brings their plans back
        void useRoutineStore.getState().fetchRoutines(true)
        void usePlanStore.getState().fetchPlans(true)
      } else await store.declineInvite(inviteId)
    } catch (err) {
      setError(errorOf(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section aria-label={t.invites.pending} className="space-y-2">
      {invites.map((invite) => {
        const name = trainerLabel(invite.trainerName, invite.trainerEmail, language)
        const busy = busyId === invite.id
        return (
          <div key={invite.id} className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 space-y-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-blue-400">{t.invites.trainerInvite}</p>
              <p className="text-sm font-semibold text-white">{t.invites.wantsToCoach(name)}</p>
            </div>
            <TrainerAccessNote trainerName={name} />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void respond(invite.id, true)}
                className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {t.invites.accept}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void respond(invite.id, false)}
                className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50"
              >
                {t.invites.decline}
              </button>
            </div>
          </div>
        )
      })}
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </section>
  )
}
