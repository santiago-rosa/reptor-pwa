import { isAppError, type AppErrorCode, type Issue } from '@/domain/errors'
import type { Dictionary } from './dictionaries'

type ServerKey = keyof Dictionary['errors']['server']

/** Server messages (Postgres `raise exception`, Supabase Auth) we know the meaning of. */
const SERVER_CODES: [RegExp, AppErrorCode][] = [
  [/^Invalid email address$/i, 'invalidEmail'],
  [/^Invite not found or no longer valid$/i, 'inviteInvalid'],
  [/^Only finished workouts can be edited$/i, 'onlyFinishedEditable'],
]
const SERVER_KEYS: [RegExp, ServerKey][] = [
  [/already your client/i, 'alreadyClient'],
  [/sent to a different email/i, 'differentEmail'],
  [/too many pending invites/i, 'tooManyInvites'],
  [/accept your own invite/i, 'ownInvite'],
  [/cannot invite yourself/i, 'inviteYourself'],
  [/not one of your active clients/i, 'notYourClient'],
  [/invalid login credentials/i, 'invalidCredentials'],
  [/user already registered/i, 'alreadyRegistered'],
  [/email not confirmed/i, 'emailNotConfirmed'],
  [/password should be at least/i, 'weakPassword'],
  [/user is banned/i, 'accountBlocked'],
  [/admin cannot be blocked/i, 'adminNotBlockable'],
  [/no account with that email/i, 'noAccountWithEmail'],
  [/already owns a gym/i, 'alreadyOwnsGym'],
  [/gym link is no longer valid/i, 'gymLinkInvalid'],
  [/already in this gym/i, 'alreadyInGym'],
  [/coach access was turned off/i, 'coachAccessOff'],
  [/only the gym owner can do this/i, 'gymOwnerOnly'],
  [/owner cannot leave the gym/i, 'ownerCannotLeave'],
  [/you are not in this gym/i, 'notInGym'],
  [/not someone the owner can remove/i, 'cannotRemove'],
]
// The browser's own network-failure text, at the end (stores wrap it: "Failed to fetch routines: TypeError: Failed to fetch")
const OFFLINE = /(?:^|\s)(?:failed to fetch|load failed|network request failed|networkerror when attempting to fetch resource\.?)$/i

/**
 * The text to show for an error, in the dictionary's language (P25.2): a coded domain error, a
 * known server message, "you're offline", or else the raw message (wrapped in a sentence in
 * Spanish, so the screen never shows bare English).
 */
export function errorText(err: unknown, t: Dictionary): string {
  if (isAppError(err)) return t.errors.codes[err.code](err.params)
  const raw = typeof err === 'string' ? err : err instanceof Error ? err.message : ''
  if (!raw) return t.errors.generic
  for (const [pattern, code] of SERVER_CODES) if (pattern.test(raw)) return t.errors.codes[code]({})
  for (const [pattern, key] of SERVER_KEYS) if (pattern.test(raw)) return t.errors.server[key]
  if (OFFLINE.test(raw)) return t.errors.offline
  return t.errors.unexpected(raw)
}

/**
 * An import issue (parser, blocker or AI hint problem) in the dictionary's language (P25.2).
 * Issues found at a place in the JSON get "Routine → Exercise #n: " in front, like the domain's
 * English message; an unknown code falls back to that message.
 */
export function issueText(issue: Issue, t: Dictionary): string {
  const blocker = issue.code in t.errors.codes ? t.errors.codes[issue.code as AppErrorCode] : undefined
  if (blocker) return blocker(issue.params)
  const format = t.importIssues.codes[issue.code]
  if (!format) return issue.message
  const { routine, routineNumber, exercise } = issue.params
  const located = routine !== undefined || routineNumber !== undefined || exercise !== undefined
  const text = format(issue.params)
  return located ? `${t.importIssues.where({ routine, routineNumber, exercise })}: ${text}` : text
}
