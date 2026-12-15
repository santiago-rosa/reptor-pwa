import { AppError } from '@/domain/errors'
import { isNetworkError } from './workoutSessionStore'
import { useOfflineQueueStore } from './offlineQueueStore'
import { useWorkoutHistoryStore } from './workoutHistoryStore'

export interface DeleteWorkoutDeps {
  queue: Pick<typeof useOfflineQueueStore, 'getState'>
  history: Pick<typeof useWorkoutHistoryStore, 'getState'>
  isOnline: () => boolean
}

const defaults: DeleteWorkoutDeps = {
  queue: useOfflineQueueStore,
  history: useWorkoutHistoryStore,
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
}

/**
 * Deletes one of the athlete's workouts (P29.4). One still waiting in the offline queue is taken
 * out of the queue and never reaches the server, so it works offline. Unless it's being uploaded
 * right now: then the athlete is asked to try again, so the upload can't bring it back. A synced
 * workout is deleted on the server (it's gone for their coaches too, with any feedback), which
 * needs a connection. History, progress and previous performance read the same lists, so they
 * update at once; other devices drop it on their next history refresh.
 */
export async function deleteWorkout(id: string, deps: DeleteWorkoutDeps = defaults): Promise<void> {
  const queue = deps.queue.getState()
  if (queue.pendingSessions.some((s) => s.id === id)) {
    if (queue.isSyncing) {
      throw new AppError('workoutSyncing', 'This workout is syncing right now. Try again in a moment.')
    }
    queue.remove(id)
    deps.history.getState().forgetSession(id)
    return
  }
  const offline = () => new AppError('deleteNeedsConnection', "You're offline. Deleting a synced workout needs a connection.")
  if (!deps.isOnline()) throw offline()
  try {
    await deps.history.getState().deleteSession(id)
  } catch (err) {
    throw isNetworkError(err) ? offline() : err
  }
}
