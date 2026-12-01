import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RequireTrainer } from '../RequireTrainer'
import { useProfileStore } from '../../stores/profileStore'

const profile = { id: 'u-1', email: 'me@example.com', fullName: null, isTrainer: false }

const renderAt = (path = '/trainer/clients') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/routines" element={<div>Athlete Home</div>} />
        <Route element={<RequireTrainer />}>
          <Route path="/trainer/clients" element={<div>Trainer Home</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

describe('RequireTrainer', () => {
  beforeEach(() => {
    useProfileStore.setState({ profile: null, hasFetched: false, error: null, loading: false })
  })

  it('renders trainer routes for trainers', () => {
    useProfileStore.setState({ profile: { ...profile, isTrainer: true }, hasFetched: true })
    renderAt()
    expect(screen.getByText('Trainer Home')).toBeInTheDocument()
  })

  it('allows a cached trainer profile before the refresh completes (offline)', () => {
    useProfileStore.setState({ profile: { ...profile, isTrainer: true }, hasFetched: false })
    renderAt()
    expect(screen.getByText('Trainer Home')).toBeInTheDocument()
  })

  it('redirects non-trainers to the athlete home', () => {
    useProfileStore.setState({ profile, hasFetched: true })
    renderAt()
    expect(screen.getByText('Athlete Home')).toBeInTheDocument()
  })

  it('shows a loader while the profile is still loading', () => {
    renderAt()
    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
    expect(screen.queryByText('Trainer Home')).not.toBeInTheDocument()
  })

  it('redirects when the profile could not be loaded', () => {
    useProfileStore.setState({ error: 'Failed to fetch' })
    renderAt()
    expect(screen.getByText('Athlete Home')).toBeInTheDocument()
  })
})
