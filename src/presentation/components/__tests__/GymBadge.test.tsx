import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GymBadge } from '../TrainerBadge'
import { useLanguageStore } from '../../i18n/languageStore'

describe('gym badge (P36.4a)', () => {
  it('names the gym a plan comes from', () => {
    render(<GymBadge item={{ orgId: 'o1', orgName: 'Iron Gym' }} />)
    expect(screen.getByTestId('gym-badge')).toHaveTextContent('Iron Gym')
    expect(screen.getByTestId('gym-badge')).toHaveAttribute('title', 'From your gym, Iron Gym')
  })

  it('says "Gym" once the member has left (the name is no longer readable)', () => {
    useLanguageStore.setState({ chosen: 'es' })
    render(<GymBadge item={{ orgId: 'o1', orgName: null }} />)
    expect(screen.getByTestId('gym-badge')).toHaveTextContent('Gimnasio')
  })

  it('shows nothing on a personal plan', () => {
    const { container } = render(<GymBadge item={{ orgName: null }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
