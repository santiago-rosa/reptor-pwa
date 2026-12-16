import path from 'path'
import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Refuse to build an app that can't reach Supabase. On 2026-12-05 production shipped with the
 * URL and key baked in as "[SENSITIVE]" (env values unreadable at build time) → black screen.
 * Any build: both values must be present and the URL must parse. Vercel production builds
 * (VERCEL_ENV=production): the URL must be a real https://<project>.supabase.co.
 */
function assertSupabaseEnv(mode: string) {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  const url = env.VITE_SUPABASE_URL ?? ''
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || ''
  const problems: string[] = []
  if (!URL.canParse(url)) problems.push(`VITE_SUPABASE_URL is not a URL (got "${url.slice(0, 40)}")`)
  if (!key || key.includes('[') || key === 'undefined') problems.push('VITE_SUPABASE_PUBLISHABLE_KEY is missing or a placeholder')
  if (process.env.VERCEL_ENV === 'production' && !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)) {
    problems.push(`production builds need https://<project>.supabase.co (got "${url.slice(0, 40)}")`)
  }
  if (problems.length) throw new Error(`Refusing to build: ${problems.join('; ')}`)
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build') assertSupabaseEnv(mode)
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'favicon.svg', 'icons.svg', 'icons/*.png'],
        workbox: {
          globPatterns: ['**/*.{js,css,html}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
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
