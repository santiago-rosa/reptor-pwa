import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { GymSection } from '../GymSection'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useLanguageStore } from '../../i18n/languageStore'

const iron = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner' as const, joinedAt: '2026-12-16T10:00:00Z' }

describe('Profile → Gym (P36.1)', () => {
  it('is hidden for anyone with no gym and no permission, and asks once', () => {
    const fetch = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ fetch })
    const { container } = render(<GymSection />)
    expect(container).toBeEmptyDOMElement()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('lets an allowed account create its gym', async () => {
    const create = vi.fn().mockImplementation(async () => {
      useOrganizationStore.setState({ memberships: [iron], canCreate: false })
    })
    useOrganizationStore.setState({ canCreate: true, create })
    render(<GymSection />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Gym name' }), { target: { value: 'Iron Gym' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create gym' }))
    await waitFor(() => expect(create).toHaveBeenCalledWith('Iron Gym'))
    expect(await screen.findByText('Iron Gym')).toBeInTheDocument()
    expect(screen.getByText('Owner')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create gym' })).not.toBeInTheDocument()
  })

  it('shows a refused creation', async () => {
    useOrganizationStore.setState({ canCreate: true, create: vi.fn().mockRejectedValue(new Error('Failed to create the gym: You already own a gym')) })
    render(<GymSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Create gym' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You already own a gym')
  })

  it('lists memberships with the role, in Spanish too', () => {
    useLanguageStore.setState({ chosen: 'es' })
    useOrganizationStore.setState({ memberships: [{ ...iron, role: 'coach' }] })
    render(<GymSection />)
    expect(screen.getByRole('heading', { name: 'Gimnasio' })).toBeInTheDocument()
    expect(screen.getByText('Entrenador')).toBeInTheDocument()
  })
})
