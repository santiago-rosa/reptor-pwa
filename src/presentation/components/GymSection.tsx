import { useEffect, useState, type FormEvent } from 'react'
import { useOrganizationStore } from '../stores/organizationStore'
import { useErrorText, useT } from '../i18n/useT'

/**
 * Profile → Gym (P36.1). Lists the gyms the user belongs to with their role, and lets an account
 * the admin allowed create its gym. Hidden for everyone else, so nothing changes for them.
 */
export function GymSection() {
  const t = useT()
  const errorOf = useErrorText()
  const memberships = useOrganizationStore((s) => s.memberships)
  const canCreate = useOrganizationStore((s) => s.canCreate)
  const create = useOrganizationStore((s) => s.create)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    void useOrganizationStore.getState().fetch()
  }, [])

  if (!memberships?.length && !canCreate) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      await create(name)
      setName('')
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{t.gym.sectionTitle}</h2>
      {memberships?.map((m) => (
        <div key={m.organization.id} className="flex items-center justify-between gap-3">
          <p className="truncate text-sm font-semibold text-fg">{m.organization.name}</p>
          <span className="shrink-0 rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-tertiary">{t.gym.roles[m.role]}</span>
        </div>
      ))}
      {canCreate && (
        <form onSubmit={(e) => void submit(e)} className="space-y-3">
          <div>
            <p className="text-sm font-semibold text-fg">{t.gym.createTitle}</p>
            <p className="text-xs text-muted">{t.gym.createBody}</p>
          </div>
          <label className="block">
            <span className="sr-only">{t.gym.nameLabel}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.gym.namePlaceholder}
              aria-label={t.gym.nameLabel}
              maxLength={80}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg placeholder:text-subtle focus:border-blue-500 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            {saving ? t.gym.creating : t.gym.create}
          </button>
          {error !== null && (
            <p role="alert" className="text-xs text-red-400">
              {errorOf(error)}
            </p>
          )}
        </form>
      )}
    </section>
  )
}
