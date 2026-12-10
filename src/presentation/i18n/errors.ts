import { isAppError, type AppErrorCode } from '@/domain/errors'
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
]
const OFFLINE = /failed to fetch|networkerror|load failed|network request failed/i

/**
 * The text to show for an error, in the dictionary's language (P25.2): a coded domain error, a
 * known server message, "you're offline", or else the raw message (wrapped in a sentence in
 * Spanish, so the screen never shows bare English).
 */
export function errorText(err: unknown, t: Dictionary): string {
  if (isAppError(err)) return t.errors.codes[err.code](err.params)
  const raw = typeof err === 'string' ? err : err instanceof Error ? err.message : ''
  if (!raw) return t.errors.unexpected('?')
  for (const [pattern, code] of SERVER_CODES) if (pattern.test(raw)) return t.errors.codes[code]({})
  for (const [pattern, key] of SERVER_KEYS) if (pattern.test(raw)) return t.errors.server[key]
  if (OFFLINE.test(raw)) return t.errors.offline
  return t.errors.unexpected(raw)
}
