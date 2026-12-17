import { useEffect } from 'react'
import { useOrganizationStore } from '../stores/organizationStore'
import { useT } from '../i18n/useT'

/**
 * Profile → Gym (P36.1): the gyms the user belongs to, with their role. Hidden for everyone who
 * isn't in a gym, so nothing changes for them. Only the app admin creates gyms.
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
        <div key={m.organization.id} className="flex items-center justify-between gap-3">
          <p className="truncate text-sm font-semibold text-fg">{m.organization.name}</p>
          <span className="shrink-0 rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-tertiary">{t.gym.roles[m.role]}</span>
        </div>
      ))}
    </section>
  )
}
