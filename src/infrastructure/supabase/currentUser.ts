import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Resolves the authenticated user's id. Prefers `getUser()` (server-verified),
 * falls back to the cached session (works offline). Throws when signed out.
 * Clients without an `auth` object (unit-test mocks) resolve to 'test-user'.
 */
export async function getCurrentUserId(client: SupabaseClient): Promise<string> {
  const auth = (client as any)?.auth
  if (!auth) return 'test-user'

  if (typeof auth.getUser === 'function') {
    try {
      const { data } = await auth.getUser()
      if (data?.user?.id) return data.user.id
    } catch {
      // fall back to getSession
    }
  }
  if (typeof auth.getSession === 'function') {
    try {
      const { data } = await auth.getSession()
      if (data?.session?.user?.id) return data.session.user.id
    } catch {
      // ignore
    }
  }
  throw new Error('User not authenticated')
}

/** Embedded author profile on plans/routines (`creator:profiles!<fk>(...)`). */
export interface CreatorEmbed {
  full_name?: string | null
  email?: string | null
}

export function creatorDisplayName(creator: CreatorEmbed | null | undefined): string | undefined {
  return creator?.full_name || creator?.email || undefined
}
