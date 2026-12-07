import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { RoutineLibraryPage } from '../RoutineLibraryPage'
import { useRoutineStore } from '../../stores/routineStore'
import { usePlanStore } from '../../stores/planStore'
import { useWorkoutSessionStore } from '../../stores/workoutSessionStore'
import type { Routine } from '@/domain/entities/Routine'
import type { Plan } from '@/domain/entities/Plan'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

describe('RoutineLibraryPage', () => {
  const mockFetchRoutines = vi.fn().mockResolvedValue(undefined)
  const mockFetchPlans = vi.fn().mockResolvedValue(undefined)
  const mockRevalidateRoutines = vi.fn().mockResolvedValue(undefined)
  const mockRevalidatePlans = vi.fn().mockResolvedValue(undefined)

  beforeEach(() => {
    vi.clearAllMocks()
    useRoutineStore.setState({
      routines: [],
      loading: false,
      error: null,
      fetchRoutines: mockFetchRoutines,
      revalidate: mockRevalidateRoutines,
      _hasHydrated: true,
      lastFetchedAt: Date.now(),
    })
    usePlanStore.setState({
      plans: [],
      loading: false,
      error: null,
      fetchPlans: mockFetchPlans,
      revalidate: mockRevalidatePlans,
      _hasHydrated: true,
      lastFetchedAt: Date.now(),
    })
    useWorkoutSessionStore.getState().discard()
  })

  it('renders empty state when library has no routines or plans', async () => {
    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('No routines yet')).toBeInTheDocument()
    })

    expect(
      screen.getByText('Create your first routine to start tracking your sets and reps.')
    ).toBeInTheDocument()
  })

  it('renders plans first and loose routines second', () => {
    const mockPlan: Plan = { id: 'p-1', name: 'Upper / Lower Split' }
    const mockPlanRoutine: Routine = {
      id: 'r-1',
      name: 'Upper Power',
      planId: 'p-1',
      exercises: [{ exerciseId: 'e-1', exerciseName: 'Bench Press', orderIndex: 0, sets: 4, repsMin: 6 }],
    }
    const mockLooseRoutine: Routine = {
      id: 'r-2',
      name: 'Full Body Quick',
      planId: null,
      exercises: [{ exerciseId: 'e-2', exerciseName: 'Squat', orderIndex: 0, sets: 3, repsMin: 10 }],
    }

    usePlanStore.setState({ plans: [mockPlan], loading: false })
    useRoutineStore.setState({ routines: [mockPlanRoutine, mockLooseRoutine], loading: false })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    expect(screen.getByText('Upper / Lower Split')).toBeInTheDocument()
    expect(screen.getByText('Upper Power')).toBeInTheDocument()
    expect(screen.getByText('Full Body Quick')).toBeInTheDocument()
  })

  it('clicking start on a routine starts session and navigates to /session', () => {
    const mockRoutine: Routine = {
      id: 'r-1',
      name: 'Push Routine',
      planId: null,
      exercises: [],
    }
    useRoutineStore.setState({ routines: [mockRoutine], loading: false })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    // Click the specific "Start" button for the routine card
    const startBtns = screen.getAllByRole('button', { name: /^start$/i })
    fireEvent.click(startBtns[0]!)

    expect(useWorkoutSessionStore.getState().activeSession?.title).toBe('Push Routine')
    expect(mockNavigate).toHaveBeenCalledWith('/session')
  })

  it('clicking start empty starts quick workout and navigates to /session', () => {
    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const startEmptyBtn = screen.getByRole('button', { name: /start empty/i })
    fireEvent.click(startEmptyBtn)

    expect(useWorkoutSessionStore.getState().activeSession?.title).toBe('Quick Workout')
    expect(mockNavigate).toHaveBeenCalledWith('/session')
  })

  it('clicking routine menu opens context menu, edit navigates to edit page', () => {
    const mockRoutine: Routine = {
      id: 'r-1',
      name: 'Push Routine',
      planId: null,
      exercises: [],
    }
    useRoutineStore.setState({ routines: [mockRoutine], loading: false })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const menuBtn = screen.getByRole('button', { name: /routine menu/i })
    fireEvent.click(menuBtn)

    expect(screen.getByText('Routine options')).toBeInTheDocument()

    const editBtn = screen.getByRole('button', { name: /edit routine/i })
    fireEvent.click(editBtn)

    expect(mockNavigate).toHaveBeenCalledWith('/routines/r-1/edit')
  })

  it('deleting routine from context menu prompts confirmation and removes routine', async () => {
    const mockDelete = vi.fn().mockResolvedValue(undefined)
    const mockRoutine: Routine = {
      id: 'r-1',
      name: 'Push Routine',
      planId: null,
      exercises: [],
    }
    useRoutineStore.setState({
      routines: [mockRoutine],
      loading: false,
      deleteRoutine: mockDelete,
    })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const menuBtn = screen.getByRole('button', { name: /routine menu/i })
    fireEvent.click(menuBtn)

    const deleteBtn = screen.getByRole('button', { name: /delete routine/i })
    fireEvent.click(deleteBtn)

    expect(screen.getByText(/are you sure you want to delete this routine/i)).toBeInTheDocument()

    const confirmBtn = screen.getByRole('button', { name: /confirm delete/i })
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('r-1')
    })
  })

  it('clicking + Plan opens CreatePlanModal and creates plan', async () => {
    const mockCreatePlan = vi.fn().mockResolvedValue({ id: 'p-new', name: 'New Split' })
    usePlanStore.setState({ createPlan: mockCreatePlan })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const addPlanBtn = screen.getByRole('button', { name: /\+ plan/i })
    fireEvent.click(addPlanBtn)

    expect(screen.getByText('New Plan Folder')).toBeInTheDocument()

    const input = screen.getByLabelText(/folder name/i)
    fireEvent.change(input, { target: { value: 'New Split' } })

    const createSubmitBtn = screen.getByRole('button', { name: /^create$/i })
    fireEvent.click(createSubmitBtn)

    await waitFor(() => {
      expect(mockCreatePlan).toHaveBeenCalledWith('New Split')
    })
  })

  it('renames plan via plan folder menu', async () => {
    const mockRenamePlan = vi.fn().mockResolvedValue({ id: 'p-1', name: 'Upper Lower Renamed' })
    const mockPlan: Plan = { id: 'p-1', name: 'Upper / Lower' }
    usePlanStore.setState({ plans: [mockPlan], renamePlan: mockRenamePlan })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const planMenuBtn = screen.getByRole('button', { name: /plan menu/i })
    fireEvent.click(planMenuBtn)

    const renameBtn = screen.getByRole('button', { name: /rename/i })
    fireEvent.click(renameBtn)

    expect(screen.getByText('Rename Plan')).toBeInTheDocument()

    const input = screen.getByLabelText(/folder name/i)
    fireEvent.change(input, { target: { value: 'Upper Lower Renamed' } })

    const saveBtn = screen.getByRole('button', { name: /^save$/i })
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(mockRenamePlan).toHaveBeenCalledWith('p-1', 'Upper Lower Renamed')
    })
  })

  it('deletes plan folder with confirmation', async () => {
    const mockDeletePlan = vi.fn().mockResolvedValue(undefined)
    const mockPlan: Plan = { id: 'p-1', name: 'Upper / Lower' }
    usePlanStore.setState({ plans: [mockPlan], deletePlan: mockDeletePlan })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const planMenuBtn = screen.getByRole('button', { name: /plan menu/i })
    fireEvent.click(planMenuBtn)

    const deleteBtn = screen.getByRole('button', { name: /^delete$/i })
    fireEvent.click(deleteBtn)

    expect(screen.getByText('Delete Plan Folder')).toBeInTheDocument()

    // Click confirm delete in the modal
    const confirmDeleteBtn = screen.getByRole('button', { name: /^delete$/i })
    fireEvent.click(confirmDeleteBtn)

    await waitFor(() => {
      expect(mockDeletePlan).toHaveBeenCalledWith('p-1')
    })
  })

  it('moves routine to plan via routine context menu and AssignPlanModal', async () => {
    const mockAssignToPlan = vi.fn().mockResolvedValue(undefined)
    const mockPlan: Plan = { id: 'p-1', name: 'Upper / Lower' }
    const mockRoutine: Routine = { id: 'r-1', name: 'Bench Focus', planId: null, exercises: [] }

    usePlanStore.setState({ plans: [mockPlan] })
    useRoutineStore.setState({
      routines: [mockRoutine],
      assignRoutineToPlan: mockAssignToPlan,
    })

    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const menuBtn = screen.getByRole('button', { name: /routine menu/i })
    fireEvent.click(menuBtn)

    const moveBtn = screen.getByRole('button', { name: /move to plan/i })
    fireEvent.click(moveBtn)

    expect(screen.getByText('Move to Plan')).toBeInTheDocument()

    // Select the plan button inside AssignPlanModal
    const planButtons = screen.getAllByText('Upper / Lower')
    // The second occurrence is inside the AssignPlanModal
    const targetPlanBtn = planButtons[planButtons.length - 1]!.closest('button')!
    fireEvent.click(targetPlanBtn)

    await waitFor(() => {
      expect(mockAssignToPlan).toHaveBeenCalledWith('r-1', 'p-1')
    })
  })

  it("badges each trainer's plans and routines and starts an assigned routine normally", () => {
    const me = 'athlete-1'
    usePlanStore.setState({
      plans: [
        { id: 'p-a', name: 'Strength Block', userId: me, createdBy: 't-alex', createdByName: 'Alex' },
        { id: 'p-b', name: 'Mobility Plan', userId: me, createdBy: 't-sam', createdByName: 'Sam' },
        { id: 'p-me', name: 'My Split', userId: me, createdBy: me },
      ],
    })
    useRoutineStore.setState({
      routines: [
        { id: 'r-a', name: 'Upper A', planId: 'p-a', userId: me, createdBy: 't-alex', createdByName: 'Alex', exercises: [] },
        { id: 'r-b', name: 'Hips', planId: 'p-b', userId: me, createdBy: 't-sam', createdByName: 'Sam', exercises: [] },
        { id: 'r-me', name: 'My Push', planId: 'p-me', userId: me, createdBy: me, exercises: [] },
        { id: 'r-loose', name: 'Finisher', planId: null, userId: me, createdBy: 't-sam', createdByName: 'Sam', exercises: [] },
        { id: 'r-mix', name: 'Alex extra', planId: 'p-me', userId: me, createdBy: 't-alex', createdByName: 'Alex', exercises: [] },
      ],
    })
    render(
      <BrowserRouter>
        <RoutineLibraryPage />
      </BrowserRouter>
    )

    const badges = screen.getAllByTestId('trainer-badge').map((b) => b.textContent)
    // Plan badges for Alex and Sam, a loose Sam routine, and Alex's routine inside the athlete's own plan.
    // Routines by the same author as their plan aren't re-badged; self-made items get none.
    expect(badges.sort()).toEqual(['Coach Alex', 'Coach Alex', 'Coach Sam', 'Coach Sam'])

    const startButtons = screen.getAllByRole('button', { name: /start$/i }).filter((b) => b.textContent?.trim() === 'Start')
    fireEvent.click(startButtons[0]!)
    expect(useWorkoutSessionStore.getState().activeSession).not.toBeNull()
    expect(mockNavigate).toHaveBeenCalledWith('/session')
  })

  describe('coach-owned items (P18.4)', () => {
    const me = 'athlete-1'
    beforeEach(() => {
      usePlanStore.setState({
        plans: [
          { id: 'p-coach', name: 'Strength Block', userId: me, createdBy: 't-alex', createdByName: 'Alex' },
          { id: 'p-me', name: 'My Split', userId: me, createdBy: me },
        ],
      })
      useRoutineStore.setState({
        routines: [
          { id: 'r-coach', name: 'Upper A', planId: 'p-coach', userId: me, createdBy: 't-alex', createdByName: 'Alex', exercises: [] },
          { id: 'r-me', name: 'My Push', planId: null, userId: me, createdBy: me, exercises: [] },
        ],
      })
    })

    const renderLibrary = () =>
      render(
        <BrowserRouter>
          <RoutineLibraryPage />
        </BrowserRouter>
      )

    it('asks for a quiet refresh on visit instead of a forced refetch (P22.2)', () => {
      renderLibrary()
      expect(mockRevalidateRoutines).toHaveBeenCalledWith()
      expect(mockRevalidatePlans).toHaveBeenCalledWith()
      expect(mockFetchRoutines).not.toHaveBeenCalled()
      expect(mockFetchPlans).not.toHaveBeenCalled()
    })

    it("shows a coach's plan and routine as start-only, with a view-only note", () => {
      renderLibrary()
      // One plan menu (the athlete's own plan) and one routine menu (the athlete's own routine)
      expect(screen.getAllByRole('button', { name: 'Plan menu' })).toHaveLength(1)
      expect(screen.getAllByRole('button', { name: 'Routine menu' })).toHaveLength(1)
      expect(screen.getByTestId('view-only')).toHaveAttribute('title', 'Assigned by Coach Alex. Only they can change it.')
      expect(screen.getAllByRole('button', { name: /start$/i }).filter((b) => b.textContent?.trim() === 'Start')).toHaveLength(2)
    })

    it("only offers the athlete's own plans when moving a routine", () => {
      renderLibrary()
      fireEvent.click(screen.getByRole('button', { name: 'Routine menu' }))
      fireEvent.click(screen.getByText('Move to Plan'))
      // "My Split" shows as a folder and as a move target; "Strength Block" only as a folder
      expect(screen.getAllByText('My Split')).toHaveLength(2)
      expect(screen.getAllByText('Strength Block')).toHaveLength(1)
    })

    it("never hides a routine whose plan isn't visible", () => {
      useRoutineStore.setState({
        routines: [{ id: 'r-orphan', name: 'Orphan', planId: 'gone-plan', userId: me, createdBy: me, exercises: [] }],
      })
      renderLibrary()
      expect(screen.getByText('Orphan')).toBeInTheDocument()
    })
  })

  describe('instant navigation (P22.2)', () => {
    const renderPage = () =>
      render(
        <BrowserRouter>
          <RoutineLibraryPage />
        </BrowserRouter>
      )

    it('shows cached routines with no skeleton while a refresh runs', () => {
      useRoutineStore.setState({ routines: [{ id: 'r-c', name: 'Cached Push', planId: null, exercises: [] }], loading: true })
      usePlanStore.setState({ loading: true })
      const { container } = renderPage()
      expect(screen.getByText('Cached Push')).toBeInTheDocument()
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
    })

    it('does not flash "No routines yet" before the caches have loaded', () => {
      usePlanStore.setState({ _hasHydrated: false })
      const { container } = renderPage()
      expect(screen.queryByText('No routines yet')).not.toBeInTheDocument()
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
    })

    it('shows the skeleton, not the empty state, until a never-loaded device hears back', () => {
      useRoutineStore.setState({ lastFetchedAt: null })
      const { container } = renderPage()
      expect(screen.queryByText('No routines yet')).not.toBeInTheDocument()
      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
    })
  })
})
