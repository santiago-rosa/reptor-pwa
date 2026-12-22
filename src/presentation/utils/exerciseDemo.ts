import { DEMO_BY_EXERCISE, DEMO_VERSION } from './exerciseDemoMap'

/** Where the rendered demos live (Cloudflare R2, ADR 56). The service worker caches this origin at runtime. */
export const DEMO_MEDIA_ORIGIN = 'https://media.reptor.app'

/**
 * The looping demonstration for a catalog exercise (P26.2), or null when it has none yet
 * (most of the catalog, and every custom exercise). Variants can share one demo.
 */
export function exerciseDemoUrl(exerciseId: string): string | null {
  const demo = DEMO_BY_EXERCISE[exerciseId]
  return demo ? `${DEMO_MEDIA_ORIGIN}/demos/${DEMO_VERSION}/${demo}.webp` : null
}
