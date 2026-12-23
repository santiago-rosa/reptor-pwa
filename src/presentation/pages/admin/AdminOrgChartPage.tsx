import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAdminStore } from '../../stores/adminStore'
import { formatDate } from '../../i18n/format'
import { useLanguage, useT } from '../../i18n/useT'
import {
  buildLinkTree,
  filterLinkTree,
  otherPlaces,
  type Here,
  type LinkTree,
  type Place,
  type TreeInvite,
  type TreeNode,
} from '../../utils/linkTree'

type Role = 'owner' | 'coach' | 'member' | 'client' | 'athlete'

const chip = 'rounded-full px-2 py-0.5 text-[11px] font-semibold'

function Badges({ node, places }: { node: TreeNode; places: Place[] }) {
  const t = useT()
  const b = t.orgChart.badges
  return (
    <span className="flex flex-wrap gap-1">
      {node.person.trainerRevoked && <span className={`${chip} bg-amber-500/15 text-warning`}>{b.trainerOff}</span>}
      {node.person.blocked && <span className={`${chip} bg-red-500/15 text-red-400`}>{b.blocked}</span>}
      {places.map((p, i) => (
        <span key={i} className={`${chip} bg-raised text-muted`}>
          {p.kind === 'gym' ? b.alsoGym(p.gymName, p.role) : p.kind === 'coaching' ? b.alsoCoaching(p.clients) : b.alsoClientOf(p.coachName)}
        </span>
      ))}
    </span>
  )
}

function PersonRow({ node, role, date, tree, here }: { node: TreeNode; role: Role; date: string; tree: LinkTree; here: Here }) {
  const t = useT()
  return (
    <li data-testid={`org-person-${node.person.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg">{node.label}</p>
        {node.person.fullName && <p className="truncate text-xs text-muted">{node.person.email}</p>}
      </div>
      <Badges node={node} places={otherPlaces(tree, node.person.id, here)} />
      <span className={`${chip} bg-blue-500/10 text-blue-400`}>{t.orgChart.roles[role]}</span>
      <span className="w-full text-xs text-subtle sm:w-auto">{date}</span>
    </li>
  )
}

function InviteRow({ invite }: { invite: TreeInvite }) {
  const t = useT()
  const language = useLanguage()
  return (
    <li data-testid={`org-invite-${invite.linkId}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-4">
      <p className="min-w-0 flex-1 truncate text-sm text-muted italic">{invite.email ?? t.orgChart.linkOnlyInvite}</p>
      <span className={`${chip} bg-raised text-muted`}>{t.orgChart.roles.invite}</span>
      <span className="w-full text-xs text-subtle sm:w-auto">{t.orgChart.invitedOn(formatDate(invite.createdOn, language))}</span>
    </li>
  )
}

/** A gym or coach: a header that expands to its people */
function Branch({ id, label, open, onToggle, title, summary, children }: {
  id: string
  /** The gym's or coach's name, for the expand button */
  label: string
  open: boolean
  onToggle: () => void
  title: ReactNode
  summary: string
  children: ReactNode
}) {
  return (
    <li className="rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`org-branch-${id}`}
          aria-label={label}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted hover:bg-raised hover:text-fg"
        >
          <svg className={`h-4 w-4 transition-transform ${open ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <div className="min-w-0 flex-1">{title}</div>
        <span className="shrink-0 text-xs text-muted">{summary}</span>
      </div>
      {open && (
        <ul id={`org-branch-${id}`} className="divide-y divide-line border-t border-line pr-3">
          {children}
        </ul>
      )}
    </li>
  )
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
        {title} <span className="text-subtle">({count})</span>
      </h2>
      {count === 0 ? <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">{empty}</p> : <ul className="space-y-2">{children}</ul>}
    </section>
  )
}

/** `/admin/org-chart` (P39.2): every gym, coach and client, and how they're linked. Read-only. */
export function AdminOrgChartPage() {
  const t = useT()
  const language = useLanguage()
  const rows = useAdminStore((s) => s.linkTree)
  const loading = useAdminStore((s) => s.linkTreeLoading)
  const error = useAdminStore((s) => s.linkTreeError)
  const [query, setQuery] = useState('')
  const [openIds, setOpenIds] = useState<Set<string>>(new Set())
  const o = t.orgChart

  useEffect(() => {
    void useAdminStore.getState().fetchLinkTree()
  }, [])

  const tree = useMemo(() => buildLinkTree(rows ?? []), [rows])
  const shown = useMemo(() => filterLinkTree(tree, query), [tree, query])
  const searching = query.trim() !== ''
  // While searching, every branch with a match is open, so the match shows in context
  const isOpen = (id: string) => searching || openIds.has(id)
  const toggle = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const allIds = [...tree.gyms.map((g) => `gym-${g.id}`), ...tree.coaches.map((c) => `coach-${c.coach.person.id}`), 'unlinked']
  const date = (iso: string) => formatDate(iso, language)
  const nothingFound = searching && !shown.gyms.length && !shown.coaches.length && !shown.unlinked.length

  if (!rows && loading) {
    return (
      <div className="flex justify-center py-16" aria-label={o.loading}>
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">{o.title}</h1>
          <p className="text-sm text-muted">{o.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={o.search}
              aria-label={o.search}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg placeholder-subtle focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button type="button" onClick={() => setOpenIds(new Set(allIds))} disabled={searching} className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50">
            {o.expandAll}
          </button>
          <button type="button" onClick={() => setOpenIds(new Set())} disabled={searching} className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-secondary hover:bg-raised disabled:opacity-50">
            {o.collapseAll}
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{o.loadFailed}</span>
          <button type="button" onClick={() => void useAdminStore.getState().fetchLinkTree()} className="rounded-lg border border-red-400/40 px-3 py-1 text-xs font-semibold hover:bg-red-500/20">
            {o.retry}
          </button>
        </div>
      )}

      {nothingFound && <p className="text-sm text-muted">{o.noMatch}</p>}

      {rows && !nothingFound && (
        <>
          {(!searching || shown.gyms.length > 0) && (
            <Section title={o.sections.gyms} count={shown.gyms.length} empty={o.empty.gyms}>
              {shown.gyms.map((gym) => {
                const here: Here = { kind: 'gym', gymId: gym.id }
                return (
                  <Branch
                    key={gym.id}
                    id={`gym-${gym.id}`}
                    label={gym.name}
                    open={isOpen(`gym-${gym.id}`)}
                    onToggle={() => toggle(`gym-${gym.id}`)}
                    title={
                      <Link to="/admin/gyms" className="truncate text-sm font-semibold text-fg hover:underline">
                        {gym.name}
                      </Link>
                    }
                    summary={`${o.coaches(gym.coaches.length)} · ${o.members(gym.members.length)}`}
                  >
                    {gym.owner ? (
                      <PersonRow node={gym.owner} role="owner" date={o.joined(date(gym.owner.linkedOn))} tree={tree} here={here} />
                    ) : (
                      !searching && <li className="py-2 pl-4 text-sm text-muted italic">{o.noOwner}</li>
                    )}
                    {gym.coaches.map((n) => (
                      <PersonRow key={n.person.id} node={n} role="coach" date={o.joined(date(n.linkedOn))} tree={tree} here={here} />
                    ))}
                    {gym.members.map((n) => (
                      <PersonRow key={n.person.id} node={n} role="member" date={o.joined(date(n.linkedOn))} tree={tree} here={here} />
                    ))}
                  </Branch>
                )
              })}
            </Section>
          )}

          {(!searching || shown.coaches.length > 0) && (
            <Section title={o.sections.coaches} count={shown.coaches.length} empty={o.empty.coaches}>
              {shown.coaches.map((branch) => {
                const coach = branch.coach
                const id = `coach-${coach.person.id}`
                const summary = [o.clients(branch.clients.length), branch.invites.length ? o.invites(branch.invites.length) : null].filter(Boolean).join(' · ')
                return (
                  <Branch
                    key={coach.person.id}
                    id={id}
                    label={coach.label}
                    open={isOpen(id)}
                    onToggle={() => toggle(id)}
                    title={
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/admin/coaches/${coach.person.id}`} aria-label={o.openCoach(coach.label)} className="truncate text-sm font-semibold text-fg hover:underline">
                          {coach.label}
                        </Link>
                        <Badges node={coach} places={otherPlaces(tree, coach.person.id, { kind: 'coaching' })} />
                      </div>
                    }
                    summary={summary}
                  >
                    {branch.clients.map((n) => (
                      <PersonRow key={n.linkId ?? n.person.id} node={n} role="client" date={o.invitedOn(date(n.linkedOn))} tree={tree} here={{ kind: 'client', coachId: coach.person.id }} />
                    ))}
                    {branch.invites.map((inv) => (
                      <InviteRow key={inv.linkId} invite={inv} />
                    ))}
                  </Branch>
                )
              })}
            </Section>
          )}

          {(!searching || shown.unlinked.length > 0) && (
            <Section title={o.sections.unlinked} count={shown.unlinked.length} empty={o.empty.unlinked}>
              <Branch
                id="unlinked"
                label={o.sections.unlinked}
                open={isOpen('unlinked')}
                onToggle={() => toggle('unlinked')}
                title={<span className="text-sm font-semibold text-fg">{o.sections.unlinked}</span>}
                summary={o.athletes(shown.unlinked.length)}
              >
                {shown.unlinked.map((n) => (
                  <PersonRow key={n.person.id} node={n} role="athlete" date={o.signedUp(date(n.linkedOn))} tree={tree} here={{ kind: 'unlinked' }} />
                ))}
              </Branch>
            </Section>
          )}
        </>
      )}
    </div>
  )
}
