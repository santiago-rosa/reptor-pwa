import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RegisterPage } from '../RegisterPage'
import { useAuthStore } from '../../stores/authStore'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
      </Routes>
    </MemoryRouter>
  )

const fill = (email: string, password: string, confirm: string) => {
  fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: password } })
  fireEvent.change(screen.getByPlaceholderText('Confirm password'), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: null, loading: false, error: null })
  })

  it('renders the registration form', () => {
    renderPage()
    expect(screen.getByText('Create your account')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('offers Google sign-up above the email form', () => {
    const signInWithGoogle = vi.fn()
    useAuthStore.setState({ signInWithGoogle })
    renderPage()
    const google = screen.getByRole('button', { name: 'Sign up with Google' })
    const email = screen.getByPlaceholderText('Email')
    expect(google.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(google)
    expect(signInWithGoogle).toHaveBeenCalled()
  })

  it('rejects mismatched passwords without calling signUp', () => {
    const signUp = vi.fn()
    useAuthStore.setState({ signUp })
    renderPage()
    fill('a@b.co', 'secret1', 'secret2')
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.')
    expect(signUp).not.toHaveBeenCalled()
  })

  it('rejects a too-short password', () => {
    const signUp = vi.fn()
    useAuthStore.setState({ signUp })
    renderPage()
    fill('a@b.co', '123', '123')
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 6/)
    expect(signUp).not.toHaveBeenCalled()
  })

  it('shows the check-your-email screen when confirmation is required', async () => {
    const signUp = vi.fn().mockResolvedValue({ ok: true, needsConfirmation: true })
    useAuthStore.setState({ signUp })
    renderPage()
    fill(' a@b.co ', 'secret1', 'secret1')
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(screen.getByText('a@b.co')).toBeInTheDocument()
    expect(signUp).toHaveBeenCalledWith('a@b.co', 'secret1')
  })

  it('shows the store error when signUp fails', async () => {
    const signUp = vi.fn().mockImplementation(async () => {
      useAuthStore.setState({ error: 'User already registered' })
      return { ok: false, needsConfirmation: false }
    })
    useAuthStore.setState({ signUp })
    renderPage()
    fill('a@b.co', 'secret1', 'secret1')
    // Known Supabase Auth messages are shown in plain words (P25.2)
    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists')
  })

  it('goes to the app when a session already exists', () => {
    useAuthStore.setState({ user: { id: 'u-1' } })
    renderPage()
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })
})
