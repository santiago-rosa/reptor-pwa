import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AdminOrgChartPage } from '../admin/AdminOrgChartPage'
import { useAdminStore } from '../../stores/adminStore'
import { useLanguageStore } from '../../i18n/languageStore'
import type { LinkTreePerson, LinkTreeRow } from '@/domain/entities/LinkTree'

const person = (id: string, fullName: string | null, over: Partial<LinkTreePerson> = {}): LinkTreePerson => ({
  id, email: `${id}@x.test`, fullName, isTrainer: false, trainerRevoked: false, blocked: false, isAdmin: false, ...over,
})
const row = (over: Partial<LinkTreeRow>): LinkTreeRow => ({
  kind: 'unlinked', linkId: null, org: null, coach: null, person: null, inviteEmail: null, linkedOn: '2026-12-01T12:00:00Z', ...over,
})
const iron = { id: 'g1', name: 'Iron Gym' }
const kim = { id: 'kim', email: 'kim@x.test', fullName: 'Kim' }
const gus = { id: 'gus', email: 'gus@x.test', fullName: 'Gus' }

const world: LinkTreeRow[] = [
  row({ kind: 'gym', org: iron }),
  row({ kind: 'gym_owner', org: iron, person: person('olga', 'Olga') }),
  row({ kind: 'gym_coach', org: iron, person: person('gus', 'Gus', { isTrainer: true }) }),
  row({ kind: 'gym_member', org: iron, person: person('mia', 'Mia') }),
  row({ kind: 'coach', person: person('kim', 'Kim', { isTrainer: true }) }),
  row({ kind: 'coach', person: person('gus', 'Gus', { isTrainer: true }) }),
  row({ kind: 'coach_client', linkId: 'l1', coach: kim, person: person('ana', 'Ana') }),
  row({ kind: 'coach_client', linkId: 'l2', coach: gus, person: person('ana', 'Ana') }),
  row({ kind: 'pending_invite', linkId: 'i1', coach: kim, inviteEmail: null }),
  row({ kind: 'unlinked', person: person('rex', null, { trainerRevoked: true }) }),
  row({ kind: 'unlinked', person: person('uma', 'Uma', { blocked: true }) }),
]

const renderPage = (rows: LinkTreeRow[] | null, extra: Record<string, unknown> = {}) => {
  useAdminStore.setState({ linkTree: rows, linkTreeLoading: false, linkTreeError: null, fetchLinkTree: vi.fn().mockResolvedValue(undefined), ...extra })
  return render(
    <MemoryRouter initialEntries={['/admin/org-chart']}>
      <Routes>
        <Route path="/admin/org-chart" element={<AdminOrgChartPage />} />
        <Route path="/admin/coaches/:id" element={<div>Coach page</div>} />
      </Routes>
    </MemoryRouter>
  )
}
const section = (name: string) => within(screen.getByRole('region', { name }))

const initialLanguage = useLanguageStore.getState().chosen
beforeEach(() => useLanguageStore.setState({ chosen: 'en' }))
afterEach(() => useLanguageStore.setState({ chosen: initialLanguage }))

describe('admin org chart page (P39.2)', () => {
  it('loads the chart and shows the three sections with counts, branches collapsed', () => {
    renderPage(world)
    expect(useAdminStore.getState().fetchLinkTree).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: /Gyms\s*\(1\)/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Personal coaches\s*\(2\)/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Athletes with no coach\s*\(2\)/ })).toBeInTheDocument()
    expect(section('Gyms').getByText('1 coach · 1 member')).toBeInTheDocument()
    expect(section('Personal coaches').getByText('1 client · 1 pending invite')).toBeInTheDocument()
    expect(screen.queryByTestId('org-person-mia')).not.toBeInTheDocument()
  })

  it('a gym expands to its owner, coaches and members, with where else they are', () => {
    renderPage(world)
    const toggle = screen.getByRole('button', { name: 'Iron Gym' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(screen.getByTestId('org-person-olga')).getByText('Owner')).toBeInTheDocument()
    const gusRow = within(screen.getByTestId('org-person-gus'))
    expect(gusRow.getByText('Coach')).toBeInTheDocument()
    expect(gusRow.getByText('coaches 1 client')).toBeInTheDocument()
    expect(within(screen.getByTestId('org-person-mia')).getByText(/^Joined /)).toBeInTheDocument()
  })

  it('a coach expands to clients (with their other coach) and invites; the name opens the coach page', () => {
    renderPage(world)
    fireEvent.click(screen.getByRole('button', { name: 'Kim' }))
    const ana = within(screen.getAllByTestId('org-person-ana')[0]!)
    expect(ana.getByText('client of Gus')).toBeInTheDocument()
    expect(ana.getByText(/^Invited /)).toBeInTheDocument()
    expect(within(screen.getByTestId('org-invite-i1')).getByText('Invite link (no email)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: "Open Kim's coach page" }))
    expect(screen.getByText('Coach page')).toBeInTheDocument()
  })

  it('flags Trainer Mode off and blocked accounts, and shows the email when there is no name', () => {
    renderPage(world)
    fireEvent.click(screen.getByRole('button', { name: 'Athletes with no coach' }))
    const rex = within(screen.getByTestId('org-person-rex'))
    expect(rex.getByText('rex@x.test')).toBeInTheDocument()
    expect(rex.getByText('Trainer Mode off')).toBeInTheDocument()
    expect(rex.getByText('Athlete')).toBeInTheDocument()
    expect(within(screen.getByTestId('org-person-uma')).getByText('Blocked')).toBeInTheDocument()
  })

  it('expand all and collapse all', () => {
    renderPage(world)
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }))
    expect(screen.getByTestId('org-person-mia')).toBeInTheDocument()
    expect(screen.getByTestId('org-person-uma')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }))
    expect(screen.queryByTestId('org-person-mia')).not.toBeInTheDocument()
  })

  it('search shows matches in context, opened; clearing restores the tree', () => {
    renderPage(world)
    const search = screen.getByRole('searchbox', { name: 'Search by name or email' })
    fireEvent.change(search, { target: { value: 'ana' } })
    expect(screen.queryByRole('region', { name: 'Gyms' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Athletes with no coach' })).not.toBeInTheDocument()
    expect(screen.getAllByTestId('org-person-ana')).toHaveLength(2) // under Kim and under Gus
    fireEvent.change(search, { target: { value: 'nobody-here' } })
    expect(screen.getByText('Nobody matches your search')).toBeInTheDocument()
    fireEvent.change(search, { target: { value: '' } })
    expect(screen.getByRole('region', { name: 'Gyms' })).toBeInTheDocument()
    expect(screen.queryByTestId('org-person-ana')).not.toBeInTheDocument()
  })

  it('says when a section is empty', () => {
    renderPage([row({ kind: 'unlinked', person: person('u', 'U') })])
    expect(section('Gyms').getByText('No gyms yet')).toBeInTheDocument()
    expect(section('Personal coaches').getByText('No coaches yet')).toBeInTheDocument()
  })

  it('a failed load offers Retry', () => {
    const fetchLinkTree = vi.fn().mockResolvedValue(undefined)
    renderPage(null, { linkTreeError: 'Not allowed', fetchLinkTree })
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load the org chart.")
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(fetchLinkTree).toHaveBeenCalledTimes(2)
  })

  it('shows a spinner on first load', () => {
    renderPage(null, { linkTreeLoading: true })
    expect(screen.getByLabelText('Loading the org chart')).toBeInTheDocument()
  })

  it('speaks Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    renderPage(world)
    expect(screen.getByRole('heading', { name: 'Organigrama' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Atletas sin entrenador\s*\(2\)/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Iron Gym' }))
    expect(within(screen.getByTestId('org-person-gus')).getByText('entrena a 1 cliente')).toBeInTheDocument()
  })
})

// The person's "⋯" menu (P39.4) holds the link action and the access actions
const openMenu = (name: string, index = 0) => fireEvent.click(screen.getAllByRole('button', { name: `Actions for ${name}` })[index]!)
const pick = (item: string) => fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: item }))

describe('unlinking from the org chart (P39.3)', () => {
  const withUnlink = (unlink = vi.fn().mockResolvedValue(undefined)) => {
    renderPage(world, { unlink })
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }))
    return unlink
  }
  const dialog = () => within(screen.getByRole('alertdialog'))

  it('a coach ↔ client link: the dialog names both and the consequence, and confirming unlinks', async () => {
    const unlink = withUnlink()
    openMenu('Ana', 1) // Ana under Kim (Gus's branch comes first)
    pick('Unlink')
    expect(dialog().getByRole('heading', { name: 'Unlink Ana from coach Kim?' })).toBeInTheDocument()
    expect(dialog().getByText(/Kim loses access to Ana's new workouts and keeps read-only access to the ones before today/)).toBeInTheDocument()
    expect(dialog().getByRole('button', { name: 'Go back' })).toHaveFocus()
    expect(unlink).not.toHaveBeenCalled()
    fireEvent.click(dialog().getByRole('button', { name: 'Unlink' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(unlink).toHaveBeenCalledWith({ kind: 'coach_client', linkId: 'l1' })
  })

  it('Go back, Escape and a tap outside close it with no change', () => {
    const unlink = withUnlink()
    const openRemove = () => {
      openMenu('Mia')
      pick('Remove')
    }
    openRemove()
    fireEvent.click(dialog().getByRole('button', { name: 'Go back' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    openRemove()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    openRemove()
    fireEvent.click(screen.getByRole('alertdialog'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(unlink).not.toHaveBeenCalled()
  })

  it('removing a gym coach or member says what stays', async () => {
    const unlink = withUnlink()
    openMenu('Gus') // the gym coach row comes before Gus's own coach header
    pick('Remove')
    expect(dialog().getByRole('heading', { name: 'Remove Gus from Iron Gym?' })).toBeInTheDocument()
    expect(dialog().getByText(/Their personal clients and Trainer Mode stay/)).toBeInTheDocument()
    fireEvent.click(dialog().getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(unlink).toHaveBeenCalledWith({ kind: 'gym', orgId: 'g1', userId: 'gus' }))
    openMenu('Mia')
    pick('Remove')
    expect(dialog().getByText(/coaches keep read-only access to Mia's gym workouts before today/)).toBeInTheDocument()
  })

  it('the owner offers Change owner, never Remove', () => {
    withUnlink()
    openMenu('Olga')
    const menu = within(screen.getByRole('menu'))
    expect(menu.getByRole('menuitem', { name: 'Change owner' })).toHaveAttribute('href', '/admin/gyms')
    expect(menu.queryByRole('menuitem', { name: 'Remove' })).not.toBeInTheDocument()
  })

  it('cancels a link-only invite', async () => {
    const unlink = withUnlink()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel invite: Invite link (no email)' }))
    expect(dialog().getByRole('heading', { name: "Cancel Kim's invite link?" })).toBeInTheDocument()
    expect(dialog().getByText('The link stops working.')).toBeInTheDocument()
    fireEvent.click(dialog().getByRole('button', { name: 'Cancel invite' }))
    await waitFor(() => expect(unlink).toHaveBeenCalledWith({ kind: 'invite', linkId: 'i1' }))
  })

  it('a refusal stays in the dialog and nothing changes', async () => {
    withUnlink(vi.fn().mockRejectedValue(new Error('Link not found or already ended')))
    openMenu('Ana')
    pick('Unlink')
    fireEvent.click(dialog().getByRole('button', { name: 'Unlink' }))
    expect(await dialog().findByRole('alert')).toBeInTheDocument()
    expect(dialog().getByRole('button', { name: 'Unlink' })).toBeEnabled()
    expect(screen.getAllByTestId('org-person-ana')).toHaveLength(2)
  })

  it('athletes with no coach have no link action', () => {
    withUnlink()
    openMenu('Uma')
    expect(within(screen.getByRole('menu')).queryByRole('menuitem', { name: /Unlink|Remove/ })).not.toBeInTheDocument()
  })

  it('speaks Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    renderPage(world, { unlink: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: 'Expandir todo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Acciones para Mia' }))
    pick('Quitar')
    expect(dialog().getByRole('heading', { name: '¿Quitar a Mia de Iron Gym?' })).toBeInTheDocument()
    expect(dialog().getByRole('button', { name: 'Volver' })).toBeInTheDocument()
  })
})

describe('revoking and blocking from the org chart (P39.4)', () => {
  const setup = (setAccessFromChart = vi.fn().mockResolvedValue(undefined)) => {
    renderPage(world, { setAccessFromChart, unlink: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }))
    return setAccessFromChart
  }
  const dialog = () => within(screen.getByRole('alertdialog'))
  const items = () => within(screen.getByRole('menu')).getAllByRole('menuitem').map((i) => i.textContent)

  it('each menu lists only what applies', () => {
    setup()
    openMenu('Kim') // a personal coach's header
    expect(items()).toEqual(['Revoke Trainer Mode', 'Block account'])
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    openMenu('Mia')
    expect(items()).toEqual(['Remove', 'Block account']) // not a coach: no Trainer Mode item
    fireEvent.keyDown(document, { key: 'Escape' })
    openMenu('rex@x.test')
    expect(items()).toEqual(['Restore Trainer Mode', 'Block account'])
    fireEvent.keyDown(document, { key: 'Escape' })
    openMenu('Uma')
    expect(items()).toEqual(['Unblock account'])
  })

  it('revoking a coach asks first, says what happens, and acts on confirm', async () => {
    const setAccess = setup()
    openMenu('Kim')
    pick('Revoke Trainer Mode')
    expect(dialog().getByRole('heading', { name: 'Revoke Trainer Mode for Kim?' })).toBeInTheDocument()
    expect(dialog().getByText(/Their clients keep their plans and workouts, and restoring brings everything back/)).toBeInTheDocument()
    expect(setAccess).not.toHaveBeenCalled()
    fireEvent.click(dialog().getByRole('button', { name: 'Yes, revoke' }))
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith('kim', { trainer: false }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('blocking any account asks first', async () => {
    const setAccess = setup()
    openMenu('Ana')
    pick('Block account')
    expect(dialog().getByRole('heading', { name: "Block Ana's account?" })).toBeInTheDocument()
    expect(dialog().getByText(/They can't sign in anymore/)).toBeInTheDocument()
    fireEvent.click(dialog().getByRole('button', { name: 'Go back' }))
    expect(setAccess).not.toHaveBeenCalled()
    openMenu('Ana')
    pick('Block account')
    fireEvent.click(dialog().getByRole('button', { name: 'Yes, block' }))
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith('ana', { blocked: true }))
  })

  it('restore and unblock are one tap; a failure shows on the row', async () => {
    const setAccess = setup(vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline')))
    openMenu('rex@x.test')
    pick('Restore Trainer Mode')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith('rex', { trainer: true }))
    openMenu('Uma')
    pick('Unblock account')
    await waitFor(() => expect(setAccess).toHaveBeenCalledWith('uma', { blocked: false }))
    expect(await within(screen.getByTestId('org-person-uma')).findByRole('alert')).toBeInTheDocument()
  })

  it('an admin account has no Block', () => {
    renderPage([row({ kind: 'coach', person: person('boss', 'Boss', { isTrainer: true, isAdmin: true }) })], { setAccessFromChart: vi.fn() })
    openMenu('Boss')
    expect(items()).toEqual(['Revoke Trainer Mode'])
  })

  it('speaks Spanish', () => {
    useLanguageStore.setState({ chosen: 'es' })
    renderPage(world, { setAccessFromChart: vi.fn(), unlink: vi.fn() })
    fireEvent.click(screen.getByRole('button', { name: 'Acciones para Kim' }))
    pick('Quitar modo entrenador')
    expect(dialog().getByRole('heading', { name: '¿Quitar el modo entrenador a Kim?' })).toBeInTheDocument()
  })
})
