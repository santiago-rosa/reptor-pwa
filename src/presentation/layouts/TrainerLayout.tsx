import { useTrainerClientsStore } from '../stores/trainerClientsStore'
import { useT } from '../i18n/useT'
import { TRAINER_HOME } from '../utils/modeMemory'
import { WorkspaceLayout } from './WorkspaceLayout'

const iconClass = 'h-5 w-5 shrink-0'

/** Workouts awaiting the coach's feedback (P30.2), shown on the Clients item. Hidden at zero. */
function PendingCount({ count, className }: { count: number; className: string }) {
  const t = useT()
  if (count === 0) return null
  return (
    <span aria-label={t.pendingFeedback.navCount(count)} className={className}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

/** Trainer Mode's shell (P16.3); the sidebar and bottom nav are shared with gyms (WorkspaceLayout, P36.3) */
export function TrainerLayout() {
  const pendingCount = useTrainerClientsStore((s) => s.pendingReviews.length)
  const t = useT()

  return (
    <WorkspaceLayout
      mode="trainer"
      brandTo={TRAINER_HOME}
      navLabel={t.nav.trainerNavigation}
      mobileNavLabel={t.nav.trainerMobileNavigation}
      sidebarTestId="trainer-sidebar"
      nav={[
        {
          to: '/trainer/clients',
          label: t.nav.clients,
          icon: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          ),
          badge: (place) =>
            place === 'sidebar' ? (
              <PendingCount count={pendingCount} className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-warning" />
            ) : (
              <PendingCount
                count={pendingCount}
                className="absolute -right-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-amber-500 px-1 text-center text-[10px] font-bold leading-4 text-inverse"
              />
            ),
        },
        {
          to: '/trainer/templates',
          label: t.nav.templates,
          icon: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          ),
        },
        {
          to: '/trainer/payments',
          label: t.nav.payments,
          icon: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          ),
        },
      ]}
    />
  )
}
