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
/** Opens the dropdown and returns the options' labels */
const openSwitch = (current: string) => {
  fireEvent.click(screen.getByRole('button', { name: `Mode: ${current}. Change mode` }))
  return screen.getAllByRole('listitem').map((li) => li.textContent)
}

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
    expect(openSwitch('Athlete')).toEqual(['Athlete', 'Trainer', 'Iron Gym', 'Owned Gym'])
    expect(screen.getByRole('button', { name: 'Athlete' })).toHaveAttribute('aria-current', 'page')
  })

  it('a gym owner without Trainer Mode sees Athlete and their gym', () => {
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'owner')] })
    renderSwitch()
    expect(openSwitch('Athlete')).toEqual(['Athlete', 'Iron Gym'])
  })

  it('opens a gym on its overview (P36.7a), and marks the current gym', () => {
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'coach'), gym('o3', 'Owned Gym', 'owner')] })
    const { unmount } = renderSwitch('gym', 'o3')
    openSwitch('Owned Gym')
    expect(screen.getByRole('button', { name: 'Owned Gym' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Iron Gym' })).not.toHaveAttribute('aria-current')
    unmount()
    render(
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route path="/start" element={<ModeSwitch current="athlete" />} />
          <Route path="/gyms/:orgId/overview" element={<p data-testid="landed">overview</p>} />
        </Routes>
      </MemoryRouter>
    )
    openSwitch('Athlete')
    fireEvent.click(screen.getByRole('button', { name: 'Iron Gym' }))
    expect(landedAt()).toHaveTextContent('overview')
  })

  it('is a compact dropdown: one button, closed until tapped; closes on Escape, a tap outside, or a choice', () => {
    useOrganizationStore.setState({ memberships: [gym('o1', 'Iron Gym', 'owner')] })
    renderSwitch()
    const toggle = screen.getByRole('button', { name: 'Mode: Athlete. Change mode' })
    expect(screen.getAllByRole('button')).toHaveLength(1)
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    fireEvent.click(toggle)
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Athlete' }))
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('loads the user\'s gyms once when they are not known yet', () => {
    const fetch = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ memberships: null, fetch })
    renderSwitch()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
