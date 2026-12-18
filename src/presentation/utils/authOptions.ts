/**
 * Email + password sign-up needs an email sender that reaches any address. Live still uses
 * Supabase's built-in sender, which only delivers to the project's team, so a stranger would
 * never get the confirmation link (P34.1). Set VITE_EMAIL_SIGNUP=on once custom SMTP is set up.
 * Email *sign-in* stays available for accounts that already exist.
 */
export const isEmailSignUpEnabled = (): boolean => import.meta.env.VITE_EMAIL_SIGNUP === 'on'

/**
 * Where Supabase sends the user back after Google sign-in or an email confirmation: the address
 * the app is open on, so every host (reptor.app, the old reptor-pwa.vercel.app, a local dev
 * server) returns to itself (P37.1; it was a per-host build setting, VITE_AUTH_REDIRECT_URL).
 * Supabase Auth only accepts addresses on its redirect list; anything else falls back to its Site URL.
 */
export const authRedirectUrl = (origin: string = window.location.origin): string => `${origin}/`
