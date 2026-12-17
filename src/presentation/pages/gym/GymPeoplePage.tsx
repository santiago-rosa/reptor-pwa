import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useOrganizationStore } from '../../stores/organizationStore'
import { GymPersonRow } from '../../components/GymPersonRow'
import { useErrorText, useT } from '../../i18n/useT'

/**
 * A gym's members or coaches (P36.3). Every staff member sees the lists; only the owner removes
 * people. Members open their detail page once gym plans arrive (P36.4).
 */
export function GymPeoplePage({ show }: { show: 'members' | 'coaches' }) {
  const t = useT()
  const errorOf = useErrorText()
  const { orgId = '' } = useParams()
  const isOwner = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId)?.role === 'owner')
  const management = useOrganizationStore((s) => s.management)
  const error = useOrganizationStore((s) => s.managementError)
  const [query, setQuery] = useState('')
  const e = t.gymEnv

  const people = useMemo(() => {
    const all = management?.orgId === orgId ? management.people : null
    if (!all) return null
    const wanted = all.filter((p) => (show === 'members' ? p.role === 'member' : p.role !== 'member'))
    const q = query.trim().toLowerCase()
    return q ? wanted.filter((p) => p.email.toLowerCase().includes(q) || (p.fullName ?? '').toLowerCase().includes(q)) : wanted
  }, [management, orgId, show, query])

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{show === 'members' ? e.membersTitle : e.coachesTitle}</h1>
        {show === 'coaches' && <p className="text-sm text-muted">{e.coachesSubtitle}</p>}
        {show === 'members' && people && !query && <p className="text-sm text-muted">{e.membersCount(people.length)}</p>}
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(error)}
        </div>
      )}

      {!people && !error && (
        <div className="flex justify-center py-12" aria-label={t.shell.loading}>
          <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      )}

      {people && (
        <section className="space-y-3">
          <input
            type="search"
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
            aria-label={e.search}
            placeholder={e.search}
            className="w-full max-w-sm rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg placeholder:text-subtle focus:border-blue-500 focus:outline-none"
          />
          {people.length === 0 ? (
            <p className="rounded-2xl border border-line bg-surface px-4 py-8 text-center text-sm text-muted">
              {query ? e.noMatch : show === 'members' ? t.gymManage.noMembers : t.gymManage.noCoaches}
            </p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
              {people.map((p) => (
                <GymPersonRow key={p.userId} orgId={orgId} person={p} canRemove={isOwner} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
