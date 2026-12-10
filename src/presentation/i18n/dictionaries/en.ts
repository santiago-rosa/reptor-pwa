/**
 * English, the source dictionary (P25.1). Group keys by screen or component. A value that
 * needs data is a function, so plurals and word order stay in each language's hands.
 * `es.ts` must match this shape exactly: `tsc` fails on a missing or extra key.
 */
export const en = {
  common: {
    exercise: 'Exercise',
    signOut: 'Sign out',
    close: 'Close',
  },
  nav: {
    routines: 'Routines',
    history: 'History',
    progress: 'Progress',
    profile: 'Profile',
    clients: 'Clients',
    templates: 'Templates',
    athlete: 'Athlete',
    trainerBadge: 'Trainer',
    switchToAthlete: 'Switch to Athlete Mode',
    trainerNavigation: 'Trainer navigation',
    trainerMobileNavigation: 'Trainer mobile navigation',
  },
  profileMenu: {
    dialogLabel: 'Profile menu',
    closeLabel: 'Close profile menu',
    fallbackName: 'Athlete',
    switchToTrainer: 'Switch to Trainer Mode',
    coachTitle: 'Coach other athletes',
    coachBody: "Manage your clients' plans, routines and progress. Your own workouts stay exactly as they are.",
    becomeTrainer: 'Become a Trainer',
    enabling: 'Enabling…',
    loadingProfile: 'Loading profile…',
    enableFailed: 'Could not enable Trainer Mode',
    language: 'Language',
  },
}

export type Dictionary = typeof en
