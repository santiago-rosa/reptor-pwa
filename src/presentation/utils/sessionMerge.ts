import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

/**
 * Merges synced history sessions with locally queued offline sessions,
 * deduplicating by session ID (preferring queued items) and sorting newest-first.
 */
export function mergeSessionsWithQueue(
  sessions: WorkoutSession[],
  pendingSessions: WorkoutSession[]
): WorkoutSession[] {
  if (pendingSessions.length === 0) return sessions

  const byId = new Map<string, WorkoutSession>()
  for (const s of sessions) {
    byId.set(s.id, s)
  }
  for (const s of pendingSessions) {
    byId.set(s.id, s)
  }

  return Array.from(byId.values()).sort((a, b) => {
    const timeA = new Date(a.startedAt).getTime()
    const timeB = new Date(b.startedAt).getTime()
    return timeB - timeA
  })
}
