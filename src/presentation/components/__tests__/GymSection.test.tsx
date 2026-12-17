import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GymSection } from '../GymSection'
import { useOrganizationStore } from '../../stores/organizationStore'
import { useLanguageStore } from '../../i18n/languageStore'

const iron = { organization: { id: 'o1', name: 'Iron Gym', logoPath: null }, role: 'owner' as const, joinedAt: '2026-12-16T10:00:00Z' }

describe('Profile → Gym (P36.1)', () => {
  it('is hidden for anyone who is not in a gym, and asks once', () => {
    const fetch = vi.fn().mockResolvedValue(undefined)
    useOrganizationStore.setState({ fetch })
    const { container } = render(<GymSection />)
    expect(container).toBeEmptyDOMElement()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('lists the user\'s gyms with their role; there is no way to create one', () => {
    useOrganizationStore.setState({ memberships: [iron] })
    render(<GymSection />)
    expect(screen.getByText('Iron Gym')).toBeInTheDocument()
    expect(screen.getByText('Owner')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('speaks Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    useOrganizationStore.setState({ memberships: [{ ...iron, role: 'coach' }] })
    render(<GymSection />)
    expect(screen.getByRole('heading', { name: 'Gimnasio' })).toBeInTheDocument()
    expect(screen.getByText('Entrenador')).toBeInTheDocument()
  })
})
