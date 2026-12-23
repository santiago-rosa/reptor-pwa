import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { GYM_NAME_MAX, type GymAction } from '@/domain/entities/Organization'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useGymDashboardStore } from '../../stores/gymDashboardStore'
import { gymHome } from '../../utils/modeMemory'
import { formatDate } from '../../i18n/format'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

const card = 'rounded-2xl border border-line bg-surface p-4'

/**
 * `/gyms/:orgId/settings` (P36.7a, rule 15), the owner's: rename the gym, and the gym's action
 * log. A coach opening it lands on the overview. The logo comes in P36.7b.
 */
export function GymSettingsPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const { orgId = '' } = useParams()
  const membership = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId))
  const rename = useOrganizationStore((s) => s.rename)
  const logOrg = useGymDashboardStore((s) => s.orgId)
  const log = useGymDashboardStore((s) => s.log)
  const logError = useGymDashboardStore((s) => s.logError)
  const isOwner = membership?.role === 'owner'
  const currentName = membership?.organization.name ?? ''
  // The field shows the gym's name until the owner starts typing
  const [draft, setDraft] = useState<string | null>(null)
  const name = draft ?? currentName
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const s = t.gymSettings

  useEffect(() => {
    if (isOwner) void useGymDashboardStore.getState().fetchLog(orgId)
  }, [isOwner, orgId])

  if (membership && !isOwner) return <Navigate to={gymHome(orgId)} replace />

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    setError(null)
    setSaved(false)
    setSaving(true)
    try {
      await rename(orgId, name)
      setDraft(null)
      setSaved(true)
      void useGymDashboardStore.getState().fetchLog(orgId)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  const describe = (a: GymAction) => {
    // The admin acts as Reptor: creating the gym, and removals from the org chart (detail 'reptor', P39.3)
    const actor = a.detail === 'reptor' ? s.reptor : (a.actorName ?? (a.action === 'create_gym' ? s.reptor : s.someone))
    const target = a.targetName ?? s.someone
    const link = (a.detail && s.linkRole[a.detail]) || s.linkFallback
    const describeAction = s.actions[a.action]
    if (!describeAction) return a.action
    return describeAction(actor, target, a.action === 'rename' ? (a.detail ?? '') : link)
  }

  const entries = logOrg === orgId ? log : null
  const unchanged = name.trim() === currentName

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{s.title}</h1>
        <p className="text-sm text-muted">{s.subtitle}</p>
      </header>

      <section aria-labelledby="gym-name-title" className={card}>
        <h2 id="gym-name-title" className="mb-3 text-base font-semibold text-fg">
          {s.nameTitle}
        </h2>
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor="gym-name" className="block text-sm font-medium text-secondary">
            {s.nameLabel}
          </label>
          <div className="flex gap-2">
            <input
              id="gym-name"
              value={name}
              maxLength={GYM_NAME_MAX + 20}
              onChange={(ev) => {
                setDraft(ev.target.value)
                setSaved(false)
              }}
              className="min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving || unchanged || !membership}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? s.saving : s.save}
            </button>
          </div>
          <p className="text-xs text-muted">{s.nameHelp}</p>
          {saved && (
            <p role="status" className="text-sm text-emerald-400">
              {s.saved}
            </p>
          )}
          {error !== null && (
            <p role="alert" className="text-sm text-red-400">
              {errorOf(error)}
            </p>
          )}
        </form>
      </section>

      <section aria-labelledby="gym-log-title" className={card}>
        <h2 id="gym-log-title" className="text-base font-semibold text-fg">
          {s.logTitle}
        </h2>
        <p className="mb-3 text-xs text-muted">{s.logSubtitle}</p>
        {logError && logOrg === orgId && (
          <p role="alert" className="text-sm text-red-400">
            {errorOf(logError)}
          </p>
        )}
        {!entries && !(logError && logOrg === orgId) && (
          <div className="flex justify-center py-6" aria-label={s.logLoading}>
            <div className="h-5 w-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          </div>
        )}
        {entries && entries.length === 0 && <p className="text-sm text-muted">{s.logEmpty}</p>}
        {entries && entries.length > 0 && (
          <ol className="divide-y divide-line/80">
            {entries.map((a) => (
              <li key={a.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0 text-sm text-fg">{describe(a)}</span>
                <time dateTime={a.createdAt} className="shrink-0 text-xs text-subtle">
                  {formatDate(new Date(a.createdAt), language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
