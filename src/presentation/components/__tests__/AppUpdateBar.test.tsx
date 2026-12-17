import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom'
import { AppUpdateBar } from '../AppUpdateBar'
import { useAppUpdateStore } from '../../stores/appUpdateStore'
import { useWorkoutSessionStore } from '../../stores/workoutSessionStore'

const renderApp = () =>
  render(
    <MemoryRouter initialEntries={['/routines']}>
      <AppUpdateBar />
      <Routes>
        <Route path="/routines" element={<Link to="/history">Go to history</Link>} />
        <Route path="/history" element={<p>History</p>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  useAppUpdateStore.setState({ ready: false, apply: null })
  useWorkoutSessionStore.setState({ activeSession: null })
})

describe('the update bar (2026-12-17)', () => {
  it('shows nothing while the app is current', () => {
    renderApp()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('offers the waiting version, and Update applies it', () => {
    const apply = vi.fn()
    useAppUpdateStore.setState({ ready: true, apply })
    renderApp()
    expect(screen.getByRole('status')).toHaveTextContent('A new version of Reptor is ready')
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Update' }))
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it('applies it on the next screen change, never on the screen the user is on', () => {
    const apply = vi.fn()
    useAppUpdateStore.setState({ ready: true, apply })
    renderApp()
    expect(apply).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('link', { name: 'Go to history' }))
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it('never in the middle of a workout: the bar stays instead', () => {
    const apply = vi.fn()
    useAppUpdateStore.setState({ ready: true, apply })
    useWorkoutSessionStore.setState({ activeSession: { id: 's1' } as never })
    renderApp()
    fireEvent.click(screen.getByRole('link', { name: 'Go to history' }))
    expect(apply).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
