import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useOrganizationStore } from '../stores/organizationStore'
import { useT } from '../i18n/useT'
import { gymHome } from '../utils/modeMemory'
import { gymInvitePath, gymMembersPath, gymSettingsPath } from '../utils/gymLinks'
import { WorkspaceLayout, type WorkspaceNavItem } from './WorkspaceLayout'

const iconClass = 'h-5 w-5 shrink-0'
const icon = (d: string) => (
  <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
  </svg>
)

/**
 * A gym's environment (P36.3), for its staff (RequireGymStaff): the same shell as Trainer Mode,
 * with the gym's name and its own sections. Invite and Settings are the owner's; on phones Settings
 * is reached from the Overview header, so the bottom bar keeps five items.
 */
export function GymLayout() {
  const t = useT()
  const { orgId = '' } = useParams()
  const membership = useOrganizationStore((s) => s.memberships?.find((m) => m.organization.id === orgId))
  const isOwner = membership?.role === 'owner'

  // The gym's people, for every page in it
  useEffect(() => {
    void useOrganizationStore.getState().fetchManagement(orgId)
  }, [orgId])

  const nav: WorkspaceNavItem[] = [
    {
      to: gymHome(orgId),
      label: t.gymEnv.overview,
      icon: icon('M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z'),
    },
    {
      to: gymMembersPath(orgId),
      label: t.gymEnv.members,
      icon: icon('M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z'),
    },
    {
      to: `/gyms/${orgId}/templates`,
      label: t.gymEnv.templates,
      icon: icon('M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10'),
    },
    {
      to: `/gyms/${orgId}/coaches`,
      label: t.gymEnv.coaches,
      icon: icon('M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z'),
    },
  ]
  if (isOwner) {
    nav.push(
      {
        to: gymInvitePath(orgId),
        label: t.gymEnv.invite,
        icon: icon('M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z'),
      },
      {
        to: gymSettingsPath(orgId),
        label: t.gymEnv.settings,
        sidebarOnly: true,
        icon: icon('M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z'),
      },
    )
  }

  return (
    <WorkspaceLayout
      mode="gym"
      gymId={orgId}
      brandTo={gymHome(orgId)}
      subtitle={membership?.organization.name}
      navLabel={t.gymEnv.navigation}
      mobileNavLabel={t.gymEnv.mobileNavigation}
      sidebarTestId="gym-sidebar"
      nav={nav}
    />
  )
}
