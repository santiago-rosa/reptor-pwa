import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ModeSwitch, type AppMode } from '../ModeSwitch'
import { useProfileStore } from '../../stores/profileStore'
import { useOrganizationStore } from '../../stores/organizationStore'
import type { OrganizationMembership, OrgRole } from '@/domain/entities/Organization'

const gym = (id: string, name: string, role: OrgRole): OrganizationMembership => ({
  organization: { id, name, logoPath: null }, role, joinedAt: '2026-12-17T10:00:00Z',
})

const renderSwitch = (current: AppMode = 'athlete', gymId?: string) =>
  render(
    <MemoryRouter initialEntries={['/start']}>
      <Routes>
        <Route path="/start" element={<ModeSwitch current={current} gymId={gymId} />} />
        <Route path="*" element={<p data-testid="landed" />} />
      </Routes>
    </MemoryRouter>
  )

const landedAt = () => screen.getByTestId('landed')

beforeEach(() => {
  useProfileStore.setState({ profile: { id: 'u1', email: 'u1@x.test', fullName: null, isTrainer: false } })
})

describe('mode switch with gyms (P36.3)', () => {
  it('is hidden for an athlete with no coaching and no gym staff role', () => {
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'member')] })
    const { container } = renderSwitch()
    expect(container).toBeEmptyDOMElement()
  })

  it('shows Athlete, Trainer and each gym the user is staff of, never one they are a member of', () => {
    useProfileStore.setState({ profile: { id: 'u1', email: 'u1@x.test', fullName: null, isTrainer: true } })
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'coach'), gym('o2', 'Box Gym', 'member'), gym('o3', 'Owned Gym', 'owner')] })
    renderSwitch()
    const labels = screen.getAllByRole('button').map((b) => b.textContent)
    expect(labels).toEqual(['Athlete', 'Trainer', 'Iron Gym', 'Owned Gym'])
    expect(screen.getByRole('button', { name: 'Athlete' })).toHaveAttribute('aria-current', 'page')
  })

  it('a gym owner without Trainer Mode sees Athlete and their gym', () => {
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'owner')] })
    renderSwitch()
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Athlete', 'Iron Gym'])
  })

  it('opens a gym on its members, and marks the current gym', () => {
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'coach'), gym('o3', 'Owned Gym', 'owner')] })
    const { unmount } = renderSwitch('gym', 'o3')
    expect(screen.getByRole('button', { name: 'Owned Gym' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Iron Gym' })).not.toHaveAttribute('aria-current')
    unmount()
    render(
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route path="/start" element={<ModeSwitch current="athlete" />} />
          <Route path="/gyms/:orgId/members" element={<p data-testid="landed">members</p>} />
        </Routes>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Iron Gym' }))
    expect(landedAt()).toHaveTextContent('members')
  })

  it('loads the user\'s gyms once when they are not known yet', () => {
    const fetch = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ memberships: null, fetch })
    renderSwitch()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
