import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { JoinCoachPage } from '../JoinCoachPage'
import { useProfileStore } from '../../stores/profileStore'
import { useAuthStore } from '../../stores/authStore'
import { useLanguageStore } from '../../i18n/languageStore'
import type { CoachInviteLookup } from '@/domain/entities/CoachInvite'

const lookup = (over: Partial<CoachInviteLookup> = {}): CoachInviteLookup => ({
  status: 'open', usedByMe: false, alreadyCoach: false, coachAccessRevoked: false, ...over,
})

const renderAt = (code = 'ABC123') =>
  render(
    <MemoryRouter initialEntries={[`/coach/join/${code}`]}>
      <Routes>
        <Route path="/coach/join/:code" element={<JoinCoachPage />} />
        <Route path="/trainer/clients" element={<div>Trainer clients page</div>} />
        <Route path="/routines" element={<div>Routines page</div>} />
      </Routes>
    </MemoryRouter>
  )

const withLookup = (result: CoachInviteLookup | null, accept = vi.fn().mockResolvedValue(undefined)) => {
  useProfileStore.setState({ lookupCoachInvite: vi.fn().mockResolvedValue(result), acceptCoachInvite: accept })
  return accept
}

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'u1', email: 'coach@x.test' } })
})

describe('coach invite links (P35.2)', () => {
  it('names the account, turns Trainer Mode on, and lands in Trainer Mode', async () => {
    const accept = withLookup(lookup())
    renderAt()
    expect(await screen.findByRole('heading', { name: "You're invited to coach on Reptor" })).toBeInTheDocument()
    expect(screen.getByText('It will be turned on for coach@x.test.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Turn on Trainer Mode' }))
    expect(await screen.findByRole('heading', { name: 'Trainer Mode is on' })).toBeInTheDocument()
    expect(accept).toHaveBeenCalledWith('ABC123')
    fireEvent.click(screen.getByRole('button', { name: 'Go to Trainer Mode' }))
    expect(screen.getByText('Trainer clients page')).toBeInTheDocument()
  })

  it('"Not now" leaves without using the link', async () => {
    const accept = withLookup(lookup())
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }))
    expect(screen.getByText('Routines page')).toBeInTheDocument()
    expect(accept).not.toHaveBeenCalled()
  })

  it('a refusal stays on the page with the error', async () => {
    withLookup(lookup(), vi.fn().mockRejectedValue(new Error('This coach invite is no longer valid')))
    renderAt()
    fireEvent.click(await screen.findByRole('button', { name: 'Turn on Trainer Mode' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn on Trainer Mode' })).toBeEnabled()
  })

  it.each([
    [null, "This link doesn't work"],
    [lookup({ status: 'used' }), 'This link was already used'],
    [lookup({ status: 'expired' }), 'This link has expired'],
    [lookup({ status: 'revoked' }), 'This link was turned off'],
  ])('explains a link that cannot be used: %o', async (result, heading) => {
    const accept = withLookup(result)
    renderAt()
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Turn on Trainer Mode' })).not.toBeInTheDocument()
    expect(accept).not.toHaveBeenCalled()
  })

  it('opened again by whoever used it, it says Trainer Mode is on', async () => {
    withLookup(lookup({ status: 'used', usedByMe: true, alreadyCoach: true }))
    renderAt()
    expect(await screen.findByRole('heading', { name: 'Trainer Mode is on' })).toBeInTheDocument()
  })

  it('an existing coach is told the link is not needed, and it stays free', async () => {
    withLookup(lookup({ alreadyCoach: true }))
    renderAt()
    expect(await screen.findByRole('heading', { name: "You're already a coach" })).toBeInTheDocument()
    expect(screen.getByText(/stays free for someone else/)).toBeInTheDocument()
  })

  it('an account whose coach access was turned off cannot use it', async () => {
    withLookup(lookup({ coachAccessRevoked: true }))
    renderAt()
    expect(await screen.findByRole('heading', { name: 'Trainer Mode is off for this account' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Turn on Trainer Mode' })).not.toBeInTheDocument()
  })

  it('a failed lookup says so', async () => {
    useProfileStore.setState({ lookupCoachInvite: vi.fn().mockRejectedValue(new Error('offline')) })
    renderAt()
    expect(await screen.findByRole('heading', { name: "Couldn't open the invite" })).toBeInTheDocument()
  })

  it('speaks Spanish', async () => {
    const before = useLanguageStore.getState().chosen
    useLanguageStore.setState({ chosen: 'es' })
    withLookup(lookup())
    renderAt()
    expect(await screen.findByRole('heading', { name: 'Te invitan a entrenar con Reptor' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activar modo entrenador' })).toBeInTheDocument()
    useLanguageStore.setState({ chosen: before })
  })
})
