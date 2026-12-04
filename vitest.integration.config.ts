import path from 'path'
import { defineConfig } from 'vitest/config'

// Real-database suites against the local Supabase stack (npm run test:integration).
// Kept apart from vite.config.ts so `npm test` stays network-free.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    name: 'integration',
    environment: 'node',
    include: ['src/**/*.int.test.ts'],
    globalSetup: './src/test/integration/globalSetup.ts',
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
