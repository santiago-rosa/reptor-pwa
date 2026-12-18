import { describe, it, expect, vi } from 'vitest'
import { createGymDashboardStore } from '../gymDashboardStore'
import { GetGymMemberActivity } from '@/domain/usecases/GetGymMemberActivity'
import { GetGymActionLog, GYM_ACTION_LOG_LIMIT } from '@/domain/usecases/GetGymActionLog'
import { GetPendingReviews } from '@/domain/usecases/GetPendingReviews'
import type { IOrganizationRepository } from '@/domain/repositories/IOrganizationRepository'
import type { IWorkoutSessionRepository } from '@/domain/repositories/IWorkoutSessionRepository'
import type { GymAction, GymMemberActivity } from '@/domain/entities/Organization'

const ana: GymMemberActivity = { userId: 'u1', joinedAt: '2026-12-01T10:00:00Z', lastWorkoutAt: '2026-12-17T10:00:00Z', workouts7d: 2, workouts30d: 5 }
const bruno: GymMemberActivity = { userId: 'u2', joinedAt: '2026-12-01T10:00:00Z', lastWorkoutAt: null, workouts7d: 0, workouts30d: 0 }
const pending = { sessionId: 's1', clientId: 'u1', title: 'Legs', startedAt: '2026-12-17T10:00:00Z' }
const renamed: GymAction = { id: 1, action: 'rename', detail: 'Iron 2', createdAt: '2026-12-18T10:00:00Z', actorName: 'Olga', targetName: null }

const setup = (org: Partial<IOrganizationRepository> = {}, sessions: Partial<IWorkoutSessionRepository> = {}) => {
  const orgRepo = {
    getMemberActivity: vi.fn().mockResolvedValue([ana, bruno]),
    listActions: vi.fn().mockResolvedValue([renamed]),
    ...org,
  } as unknown as IOrganizationRepository
  const sessionRepo = { findAwaitingReview: vi.fn().mockResolvedValue([pending]), ...sessions } as unknown as IWorkoutSessionRepository
  const store = createGymDashboardStore({
    getMemberActivity: new GetGymMemberActivity(orgRepo),
    getPendingReviews: new GetPendingReviews(sessionRepo),
    getActionLog: new GetGymActionLog(orgRepo),
  })
  return { store, orgRepo, sessionRepo }
}

describe('gymDashboardStore (P36.7a)', () => {
  it('loads the members\' activity, then the workouts waiting for feedback from those current members', async () => {
    const { store, sessionRepo } = setup()
    await store.getState().fetch('o1')
    expect(store.getState()).toMatchObject({ orgId: 'o1', activity: [ana, bruno], pendingReviews: [pending], error: null })
    expect(sessionRepo.findAwaitingReview).toHaveBeenCalledWith(['u1', 'u2'], expect.any(Date))
  })

  it('a failing feedback list leaves it empty, never the dashboard', async () => {
    const { store } = setup({}, { findAwaitingReview: vi.fn().mockRejectedValue(new Error('offline')) })
    await store.getState().fetch('o1')
    expect(store.getState()).toMatchObject({ activity: [ana, bruno], pendingReviews: [], error: null })
  })

  it('keeps the error when the activity fails, and skips the feedback query for an empty gym', async () => {
    const failing = setup({ getMemberActivity: vi.fn().mockRejectedValue(new Error('Only the gym staff can do this')) })
    await failing.store.getState().fetch('o1')
    expect(failing.store.getState()).toMatchObject({ activity: null, error: 'Only the gym staff can do this' })
    const empty = setup({ getMemberActivity: vi.fn().mockResolvedValue([]) })
    await empty.store.getState().fetch('o1')
    expect(empty.sessionRepo.findAwaitingReview).not.toHaveBeenCalled()
  })

  it('another gym never shows while loading, and a slower answer for the previous gym is dropped', async () => {
    let resolveFirst!: (v: GymMemberActivity[]) => void
    const getMemberActivity = vi.fn()
      .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce([bruno])
    const { store } = setup({ getMemberActivity })
    store.setState({ orgId: 'o1', activity: [ana] })
    const first = store.getState().fetch('o1')
    await store.getState().fetch('o2')
    resolveFirst([ana])
    await first
    expect(store.getState()).toMatchObject({ orgId: 'o2', activity: [bruno] })
  })

  it('loads the owner\'s action log', async () => {
    const { store, orgRepo } = setup()
    await store.getState().fetchLog('o1')
    expect(store.getState()).toMatchObject({ log: [renamed], logError: null })
    expect(orgRepo.listActions).toHaveBeenCalledWith('o1', GYM_ACTION_LOG_LIMIT)
    const failing = setup({ listActions: vi.fn().mockRejectedValue(new Error('Only the gym owner can do this')) })
    await failing.store.getState().fetchLog('o1')
    expect(failing.store.getState()).toMatchObject({ log: null, logError: 'Only the gym owner can do this' })
  })

  it('reset drops an answer still in flight (sign-out)', async () => {
    let resolve!: (v: GymMemberActivity[]) => void
    const { store } = setup({ getMemberActivity: vi.fn().mockReturnValue(new Promise((r) => (resolve = r))) })
    const pending = store.getState().fetch('o1')
    store.getState().reset()
    resolve([ana])
    await pending
    expect(store.getState()).toMatchObject({ orgId: null, activity: null })
  })
})
