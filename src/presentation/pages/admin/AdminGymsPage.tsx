import { useEffect, useState, type FormEvent } from 'react'
import type { AdminOrganization } from '@/domain/entities/Organization'
import { useAdminStore } from '../../stores/adminStore'
import { formatDate, formatNumber } from '../../i18n/format'
import { useErrorText, useLanguage, useT } from '../../i18n/useT'

const input =
  'w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder:text-subtle focus:border-blue-500 focus:outline-none'

/** Links or changes one gym's owner, inline in its row */
function OwnerCell({ gym }: { gym: AdminOrganization }) {
  const t = useT()
  const errorOf = useErrorText()
  const setOwner = useAdminStore((s) => s.setOrganizationOwner)
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const g = t.adminGyms

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await setOwner(gym.id, email)
      setEditing(false)
      setEmail('')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      {gym.owner ? (
        <div>
          <div className="font-medium text-fg">{gym.owner.fullName?.trim() || gym.owner.email}</div>
          {gym.owner.fullName?.trim() && <div className="text-xs text-muted">{gym.owner.email}</div>}
        </div>
      ) : (
        <div className="text-subtle">{g.noOwner}</div>
      )}
      {editing ? (
        <form onSubmit={(e) => void save(e)} className="space-y-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label={g.newOwnerLabel}
            placeholder={g.ownerPlaceholder}
            className={input}
          />
          {gym.owner && <p className="text-xs text-muted">{g.changeHint}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(false)} disabled={busy} className="rounded-lg border border-line-strong px-3 py-1 text-xs font-semibold text-secondary hover:bg-raised">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
              {g.save}
            </button>
          </div>
          {error !== null && (
            <p role="alert" className="text-xs text-red-400">
              {errorOf(error)}
            </p>
          )}
        </form>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="text-xs font-semibold text-blue-400 hover:underline">
          {gym.owner ? g.changeOwner : g.linkOwner}
        </button>
      )}
    </div>
  )
}

/** `/admin/gyms` (P36.1): only the app admin creates gyms and links their owners; every gym at a glance. */
export function AdminGymsPage() {
  const t = useT()
  const errorOf = useErrorText()
  const language = useLanguage()
  const gyms = useAdminStore((s) => s.organizations)
  const listError = useAdminStore((s) => s.organizationsError)
  const createGym = useAdminStore((s) => s.createOrganization)
  const [name, setName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const g = t.adminGyms

  useEffect(() => {
    void useAdminStore.getState().fetchOrganizations()
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await createGym({ name, ownerEmail: ownerEmail || null })
      setName('')
      setOwnerEmail('')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{g.title}</h1>
        <p className="text-sm text-muted">{g.subtitle}</p>
      </header>

      <form onSubmit={(e) => void submit(e)} aria-labelledby="new-gym" className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <h2 id="new-gym" className="text-base font-semibold text-fg">
          {g.createTitle}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label={g.nameLabel} placeholder={g.namePlaceholder} maxLength={80} className={input} />
          <input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} aria-label={g.ownerLabel} placeholder={g.ownerPlaceholder} className={input} />
        </div>
        <p className="text-xs text-muted">{g.ownerHint}</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {error !== null ? (
            <p role="alert" className="text-sm text-red-400">
              {errorOf(error)}
            </p>
          ) : (
            <span />
          )}
          <button type="submit" disabled={busy} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
            {busy ? g.creating : g.create}
          </button>
        </div>
      </form>

      {listError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(listError)}
        </div>
      )}

      {gyms && (
        <section aria-labelledby="gyms-list" className="space-y-3">
          <h2 id="gyms-list" className="text-lg font-semibold text-fg">
            {g.count(gyms.length)}
          </h2>
          {gyms.length === 0 ? (
            <p className="rounded-2xl border border-line bg-surface px-4 py-8 text-center text-sm text-muted">{g.noGyms}</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">{g.columns.name}</th>
                    <th scope="col" className="px-4 py-3 font-medium">{g.columns.owner}</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">{g.columns.coaches}</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">{g.columns.members}</th>
                    <th scope="col" className="px-4 py-3 font-medium">{g.columns.createdAt}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {gyms.map((gym) => (
                    <tr key={gym.id} data-testid="admin-gym-row" className="align-top">
                      <td className="px-4 py-3 font-medium text-fg">{gym.name}</td>
                      <td className="px-4 py-3">
                        <OwnerCell gym={gym} />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-fg">{formatNumber(gym.coaches, language)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-fg">{formatNumber(gym.members, language)}</td>
                      <td className="px-4 py-3 text-tertiary">{formatDate(gym.createdAt, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
