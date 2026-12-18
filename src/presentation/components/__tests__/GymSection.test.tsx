import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { GymSection } from '../GymSection'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useLanguageStore } from '../../i18n/languageStore'

const iron = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner' as const, joinedAt: '2026-12-16T10:00:00Z' }

describe('Profile → Gym (P36.1)', () => {
  it('is hidden for anyone who is not in a gym, and asks once', () => {
    const fetch = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ fetch })
    const { container } = render(<MemoryRouter><GymSection /></MemoryRouter>)
    expect(container).toBeEmptyDOMElement()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('lists the user\'s gyms with their role; the owner opens the gym, never leaves', () => {
    useOrganizationStore.setState({ memberships: [iron] })
    render(<MemoryRouter><GymSection /></MemoryRouter>)
    expect(screen.getByText('Iron Gym')).toBeInTheDocument()
    expect(screen.getByText('Owner')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/gyms/o1/overview')
    expect(screen.queryByRole('button', { name: 'Leave' })).not.toBeInTheDocument()
  })

  it('a coach opens the gym and can also leave it (P36.3)', () => {
    useOrganizationStore.setState({ memberships: [{ ...iron, role: 'coach' }] })
    render(<MemoryRouter><GymSection /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/gyms/o1/overview')
    expect(screen.getByRole('button', { name: 'Leave' })).toBeInTheDocument()
  })

  it('a member leaves after confirming (P36.2)', async () => {
    const leave = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ memberships: [{ ...iron, role: 'member' }], leave })
    render(<MemoryRouter><GymSection /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: 'Open' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(screen.getByText(/Your workouts and plans stay yours/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Yes, leave' }))
    await waitFor(() => expect(leave).toHaveBeenCalledWith('o1'))
  })

  it('a coach is reminded their own clients are not affected, and sees a refusal', async () => {
    useOrganizationStore.setState({ memberships: [{ ...iron, role: 'coach' }], leave: vi.fn().mockRejectedValue(new Error('Failed: You are not in this gym')) })
    render(<MemoryRouter><GymSection /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(screen.getByText(/Your own clients aren't affected/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Yes, leave' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("You're not in this gym anymore")
  })

  it('speaks Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    useOrganizationStore.setState({ memberships: [{ ...iron, role: 'coach' }] })
    render(<MemoryRouter><GymSection /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Gimnasio' })).toBeInTheDocument()
    expect(screen.getByText('Entrenador')).toBeInTheDocument()
  })
})
