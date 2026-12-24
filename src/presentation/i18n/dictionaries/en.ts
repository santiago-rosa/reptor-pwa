/**
 * English, the source dictionary (P25.1). Group keys by screen or component. A value that
 * needs data is a function, so plurals and word order stay in each language's hands.
 * `es.ts` must match this shape exactly: `tsc` fails on a missing or extra key.
 */
import { sharedMessages } from '../messages/shared'
import { errorMessages } from '../messages/errors'
import { authMessages } from '../messages/auth'
import { routineMessages } from '../messages/routines'
import { builderMessages } from '../messages/builder'
import { exerciseMessages } from '../messages/exercises'
import { workoutMessages } from '../messages/workout'
import { historyMessages } from '../messages/history'
import { coachingMessages } from '../messages/coaching'
import { trainerMessages } from '../messages/trainer'
import { importMessages } from '../messages/import'
import { adminMessages } from '../messages/admin'
import { legalMessages } from '../messages/legal'
import { supportMessages } from '../messages/support'
import { coachAccessMessages } from '../messages/coachAccess'
import { organizationMessages } from '../messages/organizations'
import { orgChartMessages } from '../messages/orgChart'
import { paymentMessages } from '../messages/payments'

export const en = {
  ...adminMessages.en,
  ...legalMessages.en,
  ...supportMessages.en,
  ...coachAccessMessages.en,
  ...organizationMessages.en,
  ...orgChartMessages.en,
  ...paymentMessages.en,
  ...importMessages.en,
  ...trainerMessages.en,
  ...coachingMessages.en,
  ...historyMessages.en,
  ...workoutMessages.en,
  ...exerciseMessages.en,
  ...builderMessages.en,
  ...sharedMessages.en,
  errors: errorMessages.en,
  ...authMessages.en,
  ...routineMessages.en,
  app: {
    title: 'Reptor Workout Tracker',
  },
  common: {
    exercise: 'Exercise',
    signOut: 'Sign out',
    close: 'Close',
    cancel: 'Cancel',
    delete: 'Delete',
    save: 'Save',
    saving: 'Saving...',
    create: 'Create',
    retry: 'Retry',
    rename: 'Rename',
    back: 'Back',
    done: 'Done',
    edit: 'Edit',
    remove: 'Remove',
    start: 'Start',
    current: 'Current',
    optional: 'optional',
  },
  nav: {
    routines: 'Routines',
    history: 'History',
    progress: 'Progress',
    profile: 'Profile',
    clients: 'Clients',
    templates: 'Templates',
    payments: 'Payments',
    athlete: 'Athlete',
    trainerBadge: 'Trainer',
    modeSwitch: 'Mode',
    modeSwitchCurrent: (mode: string) => `Mode: ${mode}. Change mode`,
    trainerNavigation: 'Trainer navigation',
    trainerMobileNavigation: 'Trainer mobile navigation',
  },
  profileMenu: {
    pageTitle: 'Profile',
    coaching: 'Coaching',
    trainerModeOn: "You're a coach on Reptor.",
    openProfile: 'Open your profile',
    fallbackName: 'Athlete',
    switchToTrainer: 'Switch to Trainer Mode',
    coachTitle: 'Coach other athletes',
    loadingProfile: 'Loading profile…',
    language: 'Language',
    theme: 'Theme',
    themes: { dark: 'Dark', light: 'Light', system: 'System' },
  },
}

export type Dictionary = typeof en
