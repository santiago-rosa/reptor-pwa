import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GymMemberDetailPage } from '../GymMemberDetailPage'
import { GymSessionDetailPage } from '../GymSessionDetailPage'
import { useOrganizationStore } from '../../../stores/organizationStore'
import { useGymMemberStore } from '../../../stores/gymMemberStore'
import { useAuthStore } from '../../../stores/authStore'
import type { WorkoutSession } from '@/domain/entities/WorkoutSession'

const legDay: WorkoutSession = {
  id: 's1', title: 'Leg day', startedAt: '2026-12-17T10:00:00Z', finishedAt: '2026-12-17T11:00:00Z',
  exercises: [{ id: 'e1', exerciseId: 'x1', exerciseName: 'Squat', orderIndex: 0, sets: [{ id: 'set1', setNumber: 1, weightKg: 100, reps: 5, isCompleted: true }] }],
} as unknown as WorkoutSession

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'me', email: 'me@x.test' } })
  useOrganizationStore.setState({
    memberships: [{ organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'coach', joinedAt: '2026-12-16T10:00:00Z' }],
    management: { orgId: 'o1', invites: [], people: [{ userId: 'm1', email: 'ana@x.test', fullName: 'Ana', role: 'member', joinedAt: '2026-12-17T10:00:00Z' }] },
  })
  useGymMemberStore.setState({
    orgId: 'o1', memberId: 'm1', plans: [], routines: [], sessions: [legDay], loading: false, error: null,
    load: vi.fn().mockResolvedValue(undefined),
    fetchSession: vi.fn().mockResolvedValue(legDay),
    reviewSession: vi.fn().mockResolvedValue({ trainerFeedback: 'Deep squats!', reviewedAt: '2026-12-18T10:00:00Z', reviewedBy: 'me' }),
  })
})

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gyms/:orgId/members/:memberId" element={<GymMemberDetailPage />} />
        <Route path="/gyms/:orgId/members/:memberId/workouts/:sessionId" element={<GymSessionDetailPage />} />
      </Routes>
    </MemoryRouter>
  )

describe('a gym member\'s workouts and progress (P36.6)', () => {
  it('opens on Plans; the Workouts tab lists finished workouts and opens one', async () => {
    renderAt('/gyms/o1/members/m1')
    expect(screen.getByRole('tab', { name: 'Plans' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('tab', { name: 'Workouts' }))
    fireEvent.click(await screen.findByText('Leg day'))
    expect(await screen.findByText('Squat')).toBeInTheDocument()
  })

  it('comes back to the Workouts tab from a workout (the tab is in the URL)', () => {
    renderAt('/gyms/o1/members/m1?tab=workouts')
    expect(screen.getByRole('tab', { name: 'Workouts' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Leg day')).toBeInTheDocument()
  })

  it('shows progress, and says when there are no workouts yet', () => {
    const { unmount } = renderAt('/gyms/o1/members/m1?tab=progress')
    expect(screen.getByRole('tab', { name: 'Progress' })).toHaveAttribute('aria-selected', 'true')
    unmount()
    useGymMemberStore.setState({ sessions: [] })
    renderAt('/gyms/o1/members/m1?tab=workouts')
    expect(screen.getByText('No workouts yet')).toBeInTheDocument()
  })
})

describe('feedback on a gym member\'s workout (P36.6)', () => {
  it('shows the workout read-only, with a way back to their workouts, and saves feedback', async () => {
    renderAt('/gyms/o1/members/m1/workouts/s1')
    expect(await screen.findByText('Squat')).toBeInTheDocument()
    expect(screen.getByText('Logged by Ana · read-only')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ana's workouts/ })).toHaveAttribute('href', '/gyms/o1/members/m1?tab=workouts')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Deep squats!' } })
    fireEvent.click(screen.getAllByRole('button').find((b) => /save|send|mark/i.test(b.textContent ?? ''))!)
    await waitFor(() => expect(useGymMemberStore.getState().reviewSession).toHaveBeenCalledWith('s1', expect.objectContaining({ feedback: 'Deep squats!' })))
  })

  it('says so when the workout isn\'t available', async () => {
    useGymMemberStore.setState({ fetchSession: vi.fn().mockResolvedValue(null) })
    renderAt('/gyms/o1/members/m1/workouts/gone')
    expect(await screen.findByText('Workout not available')).toBeInTheDocument()
  })
})
