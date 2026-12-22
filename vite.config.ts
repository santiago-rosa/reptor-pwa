import path from 'path'
import { execSync } from 'node:child_process'
import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Refuse to build an app that can't reach Supabase. On 2026-12-05 production shipped with the
 * URL and key baked in as "[SENSITIVE]" (env values unreadable at build time) → black screen.
 * Any build: both values must be present and the URL must parse. Production builds, on any host
 * (PRODUCTION_BUILD=1, set by CI's deploy job; VERCEL_ENV=production on Vercel's remote build):
 * the URL must be a real https://<project>.supabase.co.
 */
function assertSupabaseEnv(mode: string) {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  const url = env.VITE_SUPABASE_URL ?? ''
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || ''
  const problems: string[] = []
  if (!URL.canParse(url)) problems.push(`VITE_SUPABASE_URL is not a URL (got "${url.slice(0, 40)}")`)
  if (!key || key.includes('[') || key === 'undefined') problems.push('VITE_SUPABASE_PUBLISHABLE_KEY is missing or a placeholder')
  const production = process.env.PRODUCTION_BUILD === '1' || process.env.VERCEL_ENV === 'production'
  if (production && !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)) {
    problems.push(`production builds need https://<project>.supabase.co (got "${url.slice(0, 40)}")`)
  }
  if (problems.length) throw new Error(`Refusing to build: ${problems.join('; ')}`)
}

/**
 * The app's version, shown in Profile, on the crash screen and in support messages, so a report
 * says which build it came from: the build date (UTC) and the commit. CI's deploy job passes it
 * (VITE_APP_COMMIT) to every host's build; locally it comes from git; otherwise "dev".
 */
function appVersion(): string {
  let commit = (process.env.VITE_APP_COMMIT || '').slice(0, 7)
  if (!commit) {
    try {
      commit = execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      commit = 'dev'
    }
  }
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '.')
  return `${date} · ${commit}`
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build') assertSupabaseEnv(mode)
  return {
    plugins: [
      react(),
      VitePWA({
        // A new version waits until the app applies it at a safe moment (registerAppUpdates):
        // right after launch, on the next screen change, or when the user taps Update
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.ico', 'favicon.svg', 'icons.svg', 'icons/*.png'],
        workbox: {
          globPatterns: ['**/*.{js,css,html}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          // Exercise demos (P26.2, ADR 56): cached the first time each one is watched, never at install.
          // The files are immutable (a restyle is a new version folder), so the cache never needs revalidating.
          // They load as plain images, so the response is opaque (status 0) on origins R2's CORS doesn't list.
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.origin === 'https://media.reptor.app' && url.pathname.startsWith('/demos/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'exercise-demos',
                expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365, purgeOnQuotaError: true },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        manifest: {
          // One manifest serves every language (P25.2): the brand name, a bilingual description
          name: 'Reptor',
          short_name: 'Reptor',
          description: 'Gym workout logger and progress tracker · Registro de entrenamientos y progreso',
          theme_color: '#030712',
          background_color: '#030712',
          display: 'standalone',
          icons: [
            {
              src: '/icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              // Android crops icons to its own shape: this one keeps the R inside the safe circle
              src: '/icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
    ],
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion()),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      // Real-database suites run separately (npm run test:integration), so npm test stays network-free
      exclude: [...configDefaults.exclude, '**/*.int.test.ts'],
    },
  }
})
