import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { LoginPage } from '../LoginPage'
import { useAuthStore } from '../../stores/authStore'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </MemoryRouter>
  )

describe('LoginPage (Google first, P34.1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // refreshSession runs on mount to pick up an OAuth redirect: keep it network-free
    useAuthStore.setState({ user: null, loading: false, error: null, refreshSession: vi.fn().mockResolvedValue(undefined) })
  })

  it('shows the mark, the tagline and Google as the main action, with the email form folded', () => {
    const signInWithGoogle = vi.fn()
    useAuthStore.setState({ signInWithGoogle })
    renderPage()
    expect(screen.getByRole('img', { name: 'Reptor' })).toBeInTheDocument()
    expect(screen.getByText('Workout tracking for coaches and their clients')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Email')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(signInWithGoogle).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Privacy & terms' })).toHaveAttribute('href', '/privacy')
  })

  it('still signs in an existing email account after opening the email form', () => {
    const signIn = vi.fn().mockResolvedValue(undefined)
    useAuthStore.setState({ signIn })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with email' }))
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'a@b.co' } })
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'secret1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(signIn).toHaveBeenCalledWith('a@b.co', 'secret1')
    expect(screen.queryByRole('button', { name: 'Sign in with email' })).not.toBeInTheDocument()
  })
})
