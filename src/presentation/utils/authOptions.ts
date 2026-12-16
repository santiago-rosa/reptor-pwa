/**
 * Email + password sign-up needs an email sender that reaches any address. Live still uses
 * Supabase's built-in sender, which only delivers to the project's team, so a stranger would
 * never get the confirmation link (P34.1). Set VITE_EMAIL_SIGNUP=on once custom SMTP is set up.
 * Email *sign-in* stays available for accounts that already exist.
 */
export const isEmailSignUpEnabled = (): boolean => import.meta.env.VITE_EMAIL_SIGNUP === 'on'
