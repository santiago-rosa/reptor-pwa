import { execFileSync } from 'node:child_process'

/** Connection details of the local Supabase stack the integration suites run against. */
export interface LocalStack {
  url: string
  anonKey: string
  serviceRoleKey: string
}

const NOT_RUNNING =
  'Local Supabase is not running. Start it with `npm run db:start`, then `npm run db:reset` for a fresh database.'

/**
 * Reads the stack from SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY when set (CI),
 * otherwise from `supabase status`. Refuses anything but a local URL, so these suites can never
 * create users or rows in the live project.
 */
export function resolveLocalStack(): LocalStack {
  const env = process.env
  let stack: LocalStack
  if (env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY) {
    stack = { url: env.SUPABASE_URL, anonKey: env.SUPABASE_ANON_KEY, serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY }
  } else {
    let raw: string
    try {
      raw = execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    } catch {
      throw new Error(NOT_RUNNING)
    }
    const json = raw.slice(raw.indexOf('{'))
    let status: Record<string, string>
    try {
      status = JSON.parse(json) as Record<string, string>
    } catch {
      throw new Error(NOT_RUNNING)
    }
    if (!status.API_URL || !status.ANON_KEY || !status.SERVICE_ROLE_KEY) throw new Error(NOT_RUNNING)
    stack = { url: status.API_URL, anonKey: status.ANON_KEY, serviceRoleKey: status.SERVICE_ROLE_KEY }
  }

  const host = new URL(stack.url).hostname
  if (!['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host)) {
    throw new Error(`Refusing to run integration tests against a non-local Supabase (${host}).`)
  }
  return stack
}

/** Fails fast with a clear message if the stack is down or the exercise catalog isn't seeded. */
export async function assertStackReady(stack: LocalStack): Promise<void> {
  const headers = { apikey: stack.serviceRoleKey, Authorization: `Bearer ${stack.serviceRoleKey}` }
  let res: Response
  try {
    res = await fetch(`${stack.url}/auth/v1/health`, { headers })
  } catch {
    throw new Error(NOT_RUNNING)
  }
  if (!res.ok) throw new Error(`${NOT_RUNNING} (auth health check returned ${res.status})`)

  const catalog = await fetch(`${stack.url}/rest/v1/exercises?select=id&limit=1`, { headers })
  const rows = catalog.ok ? ((await catalog.json()) as unknown[]) : []
  if (rows.length === 0) {
    throw new Error('The local database has no exercise catalog. Run `npm run db:reset` to rebuild it from the migrations and seed.')
  }
}
