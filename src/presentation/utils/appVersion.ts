/** This build's version, e.g. "2026.12.17 · a1b2c3d" (build date · commit); set in vite.config.ts */
export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION ?? 'dev'
