import '@testing-library/jest-dom'
import { afterEach, beforeEach } from 'vitest'
import { useLanguageStore } from '@/presentation/i18n/languageStore'
import { useAdminStore } from '@/presentation/stores/adminStore'
import { useOrganizationStore } from '@/presentation/stores/organizationStore'

// jsdom doesn't implement ResizeObserver; recharts' ResponsiveContainer needs it.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// Tests run in the default language (P25.1): undo any language switch a test made
afterEach(() => {
  useLanguageStore.setState({ chosen: null })
  try {
    localStorage.removeItem('reptor:language')
  } catch {
    // no storage in this environment
  }
})

// Tests stay network-free (P33.1): the profile menu asks the database whether the user is an
// admin, so every test starts as "not an admin". Admin tests set the state they need.
beforeEach(() => {
  useAdminStore.setState({
    isAdmin: false,
    overview: null,
    loading: false,
    error: null,
    coaches: null,
    coachesLoading: false,
    coachesError: null,
    coachDetail: null,
    coachDetailLoading: false,
    coachDetailError: null,
    subscriptions: null,
    subscriptionsError: null,
    // P36.1: the coach page's Account panel asks for the gym permission
    gymStatus: null,
    fetchGymStatus: async () => {},
  })
  // P36.1: Profile asks for the user's gyms. Every test starts with none and no permission;
  // gym tests set the state they need.
  useOrganizationStore.setState({ memberships: [], canCreate: false, error: null, fetch: async () => {} })
})
