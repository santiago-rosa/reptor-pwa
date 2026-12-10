import { useEffect, useState } from 'react'
import { useTrainerConnectionsStore } from '../stores/trainerConnectionsStore'
import { useRoutineStore } from '../stores/routineStore'
import { usePlanStore } from '../stores/planStore'
import { trainerLabel } from '../utils/trainerFormat'
import { useErrorText, useLanguage, useT } from '../i18n/useT'

/** Connected trainers with a two-step Disconnect, shown in the Profile menu. */
export function MyTrainersSection() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const trainers = useTrainerConnectionsStore((s) => s.trainers)
  const loadError = useTrainerConnectionsStore((s) => s.error)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The store isn't persisted and starts empty: only say "no coach" once a fetch has confirmed it
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    if (navigator.onLine) {
      void useTrainerConnectionsStore
        .getState()
        .fetchConnections()
        .finally(() => setChecked(true))
    }
  }, [])

  if (trainers.length === 0) {
    // Offline, still loading, or the load failed: we don't know, so show nothing (as before)
    if (!checked || loadError) return null
    return (
      <section aria-label={t.myTrainers.title} className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-gray-500">{t.myTrainers.title}</p>
        <div className="rounded-xl border border-gray-800 bg-gray-950/60 px-3 py-2.5 space-y-1">
          <p className="text-sm font-medium text-white">{t.myTrainers.noCoach}</p>
          <p className="text-xs text-gray-400">{t.myTrainers.noCoachBody}</p>
        </div>
      </section>
    )
  }

  const disconnect = async (linkId: string) => {
    setBusy(true)
    setError(null)
    try {
      await useTrainerConnectionsStore.getState().disconnectTrainer(linkId)
      setConfirmId(null)
      // The trainer's plans leave with them: drop them from the cached library
      void useRoutineStore.getState().fetchRoutines(true)
      void usePlanStore.getState().fetchPlans(true)
    } catch (err) {
      setError(errorOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label={t.myTrainers.title} className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wider text-gray-500">{t.myTrainers.title}</p>
      <ul className="space-y-1.5">
        {trainers.map((link) => {
          const name = trainerLabel(link.trainerName, link.trainerEmail, language)
          return (
            <li key={link.id} className="rounded-xl border border-gray-800 bg-gray-950/60 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm text-white">{name}</span>
                {confirmId !== link.id && (
                  <button
                    type="button"
                    onClick={() => setConfirmId(link.id)}
                    className="shrink-0 text-xs text-gray-400 hover:text-red-300"
                  >
                    {t.myTrainers.disconnect}
                  </button>
                )}
              </div>
              {confirmId === link.id && (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-gray-400">{t.myTrainers.disconnectBody(name)}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void disconnect(link.id)}
                      className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                    >
                      {t.myTrainers.confirmDisconnect}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="flex-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </section>
  )
}
