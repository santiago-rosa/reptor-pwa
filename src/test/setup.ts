import '@testing-library/jest-dom'
import { afterEach } from 'vitest'
import { useLanguageStore } from '@/presentation/i18n/languageStore'

// jsdom doesn't implement ResizeObserver; recharts' ResponsiveContainer needs it.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// Tests run in the default language (P25.1): undo any language switch a test made
afterEach(() => {
  useLanguageStore.setState({ chosen: null })
  try {
    localStorage.removeItem('reptor:language')
  } catch {
    // no storage in this environment
  }
})
