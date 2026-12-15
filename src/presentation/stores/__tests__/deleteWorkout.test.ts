import { describe, it, expect, vi } from 'vitest'
import { deleteWorkout, type DeleteWorkoutDeps } from '../deleteWorkout'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const queued: WorkoutSession = { id: 'q1', title: 'Queued', startedAt: '2026-12-10T10:00:00Z', finishedAt: '2026-12-10T11:00:00Z', exercises: [] }

const deps = (over: { pending?: WorkoutSession[]; isSyncing?: boolean; online?: boolean; deleteSession?: ReturnType<typeof vi.fn> } = {}) => {
  const remove = vi.fn()
  const forgetSession = vi.fn()
  const deleteSession = over.deleteSession ?? vi.fn().mockResolvedValue(undefined)
  const d = {
    queue: { getState: () => ({ pendingSessions: over.pending ?? [], isSyncing: over.isSyncing ?? false, remove }) },
    history: { getState: () => ({ deleteSession, forgetSession }) },
    isOnline: () => over.online ?? true,
  } as unknown as DeleteWorkoutDeps
  return { d, remove, forgetSession, deleteSession }
}

describe('deleting a workout (P29.4)', () => {
  it('takes a workout that has not synced out of the queue, offline too, and never calls the server', async () => {
    const { d, remove, forgetSession, deleteSession } = deps({ pending: [queued], online: false })
    await deleteWorkout('q1', d)
    expect(remove).toHaveBeenCalledWith('q1')
    expect(forgetSession).toHaveBeenCalledWith('q1')
    expect(deleteSession).not.toHaveBeenCalled()
  })

  it('asks to try again while that workout is being uploaded', async () => {
    const { d, remove } = deps({ pending: [queued], isSyncing: true })
    await expect(deleteWorkout('q1', d)).rejects.toMatchObject({ code: 'workoutSyncing' })
    expect(remove).not.toHaveBeenCalled()
  })

  it('deletes a synced workout on the server', async () => {
    const { d, deleteSession } = deps()
    await deleteWorkout('s1', d)
    expect(deleteSession).toHaveBeenCalledWith('s1')
  })

  it('needs a connection for a synced workout, offline or on a network error', async () => {
    const offline = deps({ online: false })
    await expect(deleteWorkout('s1', offline.d)).rejects.toMatchObject({ code: 'deleteNeedsConnection' })
    expect(offline.deleteSession).not.toHaveBeenCalled()

    const flaky = deps({ deleteSession: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) })
    await expect(deleteWorkout('s1', flaky.d)).rejects.toMatchObject({ code: 'deleteNeedsConnection' })

    const refused = deps({ deleteSession: vi.fn().mockRejectedValue(new Error('Failed to delete workout session: boom')) })
    await expect(deleteWorkout('s1', refused.d)).rejects.toThrow('boom')
  })
})
