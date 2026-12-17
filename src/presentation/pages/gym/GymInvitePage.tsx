import { Navigate, useParams } from 'react-router-dom'
import { useOrganizationStore } from '../../stores/organizationStore'
import { GymInviteCard } from '../../components/GymInviteCard'
import { gymHome } from '../../utils/modeMemory'
import { useErrorText, useT } from '../../i18n/useT'

/** `/gyms/:orgId/invite` (P36.2, moved into the gym in P36.3): the owner's coach and member links */
export function GymInvitePage() {
  const t = useT()
  const errorOf = useErrorText()
  const { orgId = '' } = useParams()
  const membership = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId))
  const management = useOrganizationStore((s) => s.management)
  const error = useOrganizationStore((s) => s.managementError)

  if (membership && membership.role !== 'owner') return <Navigate to={gymHome(orgId)} replace />
  const data = management?.orgId === orgId ? management : null

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{t.gymEnv.inviteTitle}</h1>
        <p className="text-sm text-muted">{t.gymManage.linksBody}</p>
      </header>
      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorOf(error)}
        </div>
      )}
      {data && membership ? (
        <div className="space-y-4">
          {(['coach', 'member'] as const).map((role) => (
            <GymInviteCard key={role} orgId={orgId} role={role} gymName={membership.organization.name} invite={data.invites.find((i) => i.role === role)} />
          ))}
        </div>
      ) : (
        !error && (
          <div className="flex justify-center py-12" aria-label={t.shell.loading}>
            <div className="h-6 w-6 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          </div>
        )
      )}
    </div>
  )
}
