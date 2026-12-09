import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useAuthStore, resetUserStores } from '../authStore'
import { useWorkoutHistoryStore } from '../workoutHistoryStore'
import { useRoutineStore } from '../routineStore'
import { usePlanStore } from '../planStore'
import { useWorkoutSessionStore } from '../workoutSessionStore'
import { useProfileStore } from '../profileStore'
import { useTemplateStore } from '../templateStore'
import { useExerciseStore } from '../exerciseStore'
import { supabase } from '@/infrastructure/supabase/client'

describe('authStore user isolation & store reset', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetUserStores()
    useAuthStore.setState({ user: null, loading: false, error: null })
  })

  it('resetUserStores clears workout sessions, routines, plans, and history', () => {
    // Populate stores with mock data
    useWorkoutHistoryStore.setState({
      sessions: [
        {
          id: 'ws-1',
          title: 'Session 1',
          userId: 'user-1',
          startedAt: new Date(),
          finishedAt: null,
          exercises: [],
        },
      ],
    })
    useRoutineStore.setState({
      routines: [
        {
          id: 'r-1',
          name: 'Chest Routine',
          userId: 'user-1',
          planId: null,
          exercises: [],
        },
      ],
    })
    usePlanStore.setState({
      plans: [
        {
          id: 'p-1',
          name: 'PPL Plan',
          userId: 'user-1',
        },
      ],
    })

    expect(useWorkoutHistoryStore.getState().sessions).toHaveLength(1)
    expect(useRoutineStore.getState().routines).toHaveLength(1)
    expect(usePlanStore.getState().plans).toHaveLength(1)

    // Call reset
    resetUserStores()

    expect(useWorkoutHistoryStore.getState().sessions).toEqual([])
    expect(useRoutineStore.getState().routines).toEqual([])
    expect(usePlanStore.getState().plans).toEqual([])
    expect(useWorkoutSessionStore.getState().activeSession).toBeNull()
  })

  it('resetUserStores clears the trainer template library', () => {
    useTemplateStore.setState({ plans: [{ id: 'tp', name: 'Block', isTemplate: true }], hasFetched: true })
    resetUserStores()
    expect(useTemplateStore.getState().plans).toEqual([])
    expect(useTemplateStore.getState().hasFetched).toBe(false)
  })

  it("resetUserStores clears the exercise cache, which holds the user's custom exercises (P23.2)", () => {
    useExerciseStore.setState({
      exercises: [{ id: 'c1', name: 'My Press', muscleGroups: [], equipment: 'other', createdBy: 'user-1' }],
      hasFetched: true,
      lastFetchedAt: Date.now(),
    })
    resetUserStores()
    expect(useExerciseStore.getState()).toMatchObject({ exercises: [], hasFetched: false, lastFetchedAt: null })
  })

  it('resetUserStores clears the cached profile', () => {
    useProfileStore.setState({
      profile: { id: 'user-1', email: 'user1@example.com', fullName: null, isTrainer: true },
      hasFetched: true,
    })
    resetUserStores()
    expect(useProfileStore.getState().profile).toBeNull()
    expect(useProfileStore.getState().hasFetched).toBe(false)
  })

  it('resets user stores on signOut', async () => {
    useAuthStore.setState({ user: { id: 'user-1', email: 'user1@example.com' } })
    useWorkoutHistoryStore.setState({
      sessions: [
        {
          id: 'ws-1',
          title: 'Session 1',
          userId: 'user-1',
          startedAt: new Date(),
          finishedAt: null,
          exercises: [],
        },
      ],
    })

    vi.spyOn(supabase.auth, 'signOut').mockResolvedValueOnce({ error: null } as any)

    await useAuthStore.getState().signOut()

    expect(useAuthStore.getState().user).toBeNull()
    expect(useWorkoutHistoryStore.getState().sessions).toEqual([])
  })

  it('resets user stores when a different user logs in', async () => {
    useAuthStore.setState({ user: { id: 'user-1', email: 'user1@example.com' } })
    useRoutineStore.setState({
      routines: [
        {
          id: 'r-1',
          name: 'Routine User 1',
          userId: 'user-1',
          planId: null,
          exercises: [],
        },
      ],
    })

    vi.spyOn(supabase.auth, 'signInWithPassword').mockResolvedValueOnce({
      data: { user: { id: 'user-2', email: 'user2@example.com' } },
      error: null,
    } as any)

    await useAuthStore.getState().signIn('user2@example.com', 'password123')

    expect(useAuthStore.getState().user?.id).toBe('user-2')
    expect(useRoutineStore.getState().routines).toEqual([])
  })

  it('preserves cached user when loadSession fails due to offline network error', async () => {
    const cachedUser = { id: 'user-1', email: 'user1@example.com' }
    useAuthStore.setState({ user: cachedUser })

    vi.spyOn(supabase.auth, 'getSession').mockResolvedValueOnce({
      data: { session: null },
      error: { message: 'Failed to fetch' },
    } as any)

    await useAuthStore.getState().loadSession()

    expect(useAuthStore.getState().user).toEqual(cachedUser)
    expect(useAuthStore.getState().loading).toBe(false)
    expect(useAuthStore.getState().error).toBeNull()
  })
})
