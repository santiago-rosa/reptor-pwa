import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TrainerPaymentsPage } from '../trainer/TrainerPaymentsPage'
import { TrainerClientDetailPage } from '../trainer/TrainerClientDetailPage'
import { TrainerClientsPage } from '../trainer/TrainerClientsPage'
import { usePaymentStore } from '../../stores/paymentStore'
import { useTrainerClientsStore } from '../../stores/trainerClientsStore'
import { useClientDetailStore } from '../../stores/clientDetailStore'
import { useAuthStore } from '../../stores/authStore'
import { AppError } from '@/domain/errors'
import {
  DEFAULT_PAYMENT_SETTINGS,
  addDays,
  localDate,
  monthStart,
  type ClientCharge,
  type ClientFee,
  type ClientPayment,
  type ClientPaymentClaim,
  type PaymentSettings,
} from '@/domain/entities/ClientPayments'
import type { TrainerClient } from '@/domain/entities/TrainerClient'

const link = (over: Partial<TrainerClient> = {}): TrainerClient => ({
  id: 'l-1', trainerId: 't', trainerName: null, trainerEmail: null, clientId: 'c-1',
  clientName: 'Maria Lopez', clientEmail: 'maria@x.co', inviteEmail: null, inviteCode: 'AAA111BBB222', status: 'active', ...over,
})

const settings = (over: Partial<PaymentSettings> = {}): PaymentSettings => ({
  ...DEFAULT_PAYMENT_SETTINGS, paymentAlias: 'juan.mp', defaultFee: 40000, ...over,
})

const paymentActions = () => ({
  fetch: vi.fn().mockResolvedValue(undefined),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  setFee: vi.fn().mockResolvedValue(undefined),
  removeFee: vi.fn().mockResolvedValue(undefined),
  refreshCharges: vi.fn().mockResolvedValue(undefined),
  recordPayment: vi.fn().mockResolvedValue(undefined),
  updatePayment: vi.fn().mockResolvedValue(undefined),
  deletePayment: vi.fn().mockResolvedValue(undefined),
  deleteCharge: vi.fn().mockResolvedValue(undefined),
  addExtraCharge: vi.fn().mockResolvedValue(undefined),
  decideClaim: vi.fn().mockResolvedValue(undefined),
})

const setPayments = (state: {
  settings?: PaymentSettings | null
  fees?: Record<string, ClientFee>
  charges?: ClientCharge[]
  payments?: ClientPayment[]
  claims?: ClientPaymentClaim[]
  loaded?: boolean
  error?: string | null
}) =>
  usePaymentStore.setState({
    settings: null, fees: {}, charges: [], payments: [], claims: [], loaded: true, loading: false, error: null, ...paymentActions(), ...state,
  })

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/trainer/payments" element={<TrainerPaymentsPage />} />
        <Route path="/trainer/clients/:clientId" element={<TrainerClientDetailPage />} />
        <Route path="/trainer/clients" element={<TrainerClientsPage />} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  useAuthStore.setState({ user: { id: 't' } as never })
  useTrainerClientsStore.setState({
    clients: [
      link(),
      link({ id: 'l-2', clientId: 'c-2', clientName: 'Ana Diaz' }),
      link({ id: 'l-3', clientId: 'c-3', clientName: 'Old Client', status: 'archived' }),
      link({ id: 'l-4', clientId: null, clientName: null, status: 'pending' }),
    ],
    stats: {}, loading: false, error: null, hasFetched: true,
    fetchClients: vi.fn().mockResolvedValue(undefined),
  })
})

describe('Payments page (P42.1)', () => {
  it('loads payments and lists current clients with their fee', () => {
    setPayments({
      settings: settings(),
      fees: { 'c-1': { clientId: 'c-1', amount: null, dueDay: null, startMonth: '2026-12-01', paused: false } },
    })
    renderAt('/trainer/payments')
    expect(usePaymentStore.getState().fetch).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Payments' })).toBeInTheDocument()

    const paid = screen.getByRole('region', { name: 'Paid up' })
    expect(within(paid).getByRole('listitem')).toHaveTextContent(/^Maria LopezARS\s40,000 a month, due on the 10thOpen$/)
    const none = screen.getByRole('region', { name: 'No fee' })
    expect(within(none).getByRole('listitem')).toHaveTextContent(/^Ana DiazNo feeSet fee$/)
    expect(within(none).getByRole('link', { name: 'Set fee' })).toHaveAttribute('href', '/trainer/clients/c-2?tab=payments')
    // A client who left and owes nothing isn't listed
    expect(screen.queryByText('Old Client')).not.toBeInTheDocument()
  })

  it('starts from the defaults and saves the settings', async () => {
    setPayments({})
    renderAt('/trainer/payments')
    expect(screen.getByLabelText('Due day')).toHaveValue('10')
    expect(screen.getByLabelText('Grace days')).toHaveValue(5)
    expect(screen.getByLabelText('Currency')).toHaveValue('ARS')

    fireEvent.change(screen.getByLabelText('Alias, CBU or CVU'), { target: { value: 'juan.mp' } })
    fireEvent.change(screen.getByLabelText('Account holder'), { target: { value: 'Juan' } })
    fireEvent.change(screen.getByLabelText('Default monthly fee'), { target: { value: '40000' } })
    fireEvent.change(screen.getByLabelText('Due day'), { target: { value: '5' } })
    fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'USD' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved'))
    expect(usePaymentStore.getState().saveSettings).toHaveBeenCalledWith({
      currency: 'USD', paymentAlias: 'juan.mp', paymentHolder: 'Juan', paymentInstructions: '',
      defaultFee: 40000, dueDay: 5, graceDays: 5,
    })
  })

  it('shows a refusal in the user\'s words, and an empty default fee is none', async () => {
    setPayments({ settings: settings() })
    usePaymentStore.setState({ saveSettings: vi.fn().mockRejectedValue(new AppError('graceDaysInvalid', 'x', { max: 28 })) })
    renderAt('/trainer/payments')
    fireEvent.change(screen.getByLabelText('Default monthly fee'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Grace days go from 0 to 28')
    expect(usePaymentStore.getState().saveSettings).toHaveBeenCalledWith(expect.objectContaining({ defaultFee: null }))
  })

  it('offers a retry when loading fails', () => {
    setPayments({ loaded: false, error: 'Failed to load payments' })
    renderAt('/trainer/payments')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(usePaymentStore.getState().fetch).toHaveBeenCalledTimes(2)
  })
})

describe('client Payments tab (P42.1)', () => {
  beforeEach(() => {
    useClientDetailStore.setState({
      clientId: 'c-1', plans: [], routines: [], sessions: [], loading: false, error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('loads payments when needed, then sets a fee with the defaults', async () => {
    setPayments({ settings: settings(), loaded: false })
    const view = renderAt('/trainer/clients/c-1?tab=payments')
    expect(usePaymentStore.getState().fetch).toHaveBeenCalled()
    usePaymentStore.setState({ loaded: true })
    view.rerender(
      <MemoryRouter initialEntries={['/trainer/clients/c-1?tab=payments']}>
        <Routes>
          <Route path="/trainer/clients/:clientId" element={<TrainerClientDetailPage />} />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByTestId('fee-status')).toHaveTextContent('No fee')
    expect(screen.getByLabelText('Amount')).toHaveAttribute('placeholder', expect.stringMatching(/^Your default: ARS\s40,000$/))
    expect(screen.getByLabelText('Due day')).toHaveDisplayValue('Your default (the 10th)')
    fireEvent.click(screen.getByRole('button', { name: 'Save fee' }))
    await waitFor(() => expect(usePaymentStore.getState().setFee).toHaveBeenCalled())
    expect(usePaymentStore.getState().setFee).toHaveBeenCalledWith({
      clientId: 'c-1', amount: null, dueDay: null, startMonth: monthStart(new Date()), paused: false,
    })
  })

  it('edits an existing fee and removes it', async () => {
    setPayments({
      settings: settings(),
      fees: { 'c-1': { clientId: 'c-1', amount: 38000, dueDay: 15, startMonth: '2026-11-01', paused: false } },
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(screen.getByTestId('fee-status')).toHaveTextContent(/ARS\s38,000 a month, due on the 15th/)
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '39000.5' } })
    fireEvent.click(screen.getByLabelText('Pause this fee'))
    fireEvent.click(screen.getByRole('button', { name: 'Save fee' }))
    await waitFor(() =>
      expect(usePaymentStore.getState().setFee).toHaveBeenCalledWith({
        clientId: 'c-1', amount: 39000.5, dueDay: 15, startMonth: '2026-11-01', paused: true,
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Remove fee' }))
    await waitFor(() => expect(usePaymentStore.getState().removeFee).toHaveBeenCalledWith('c-1'))
  })

  it('without a default fee, an amount is needed', () => {
    setPayments({ settings: null })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(screen.getByText(/You have no default fee yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save fee' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '100' } })
    expect(screen.getByRole('button', { name: 'Save fee' })).toBeEnabled()
  })

  it('a client who left: the fee is read-only but can be removed', () => {
    useTrainerClientsStore.setState({ clients: [link({ status: 'archived', endedAt: '2026-12-20T00:00:00Z' })] })
    setPayments({
      settings: settings(),
      fees: { 'c-1': { clientId: 'c-1', amount: null, dueDay: null, startMonth: '2026-11-01', paused: false } },
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(screen.getByText(/has left, so their fee can't be changed/)).toBeInTheDocument()
    expect(screen.getByLabelText('Amount')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save fee' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove fee' })).toBeEnabled()
  })
})

describe('charges and payments (P42.2)', () => {
  const today = localDate(new Date())
  const charge = (id: string, dueDate: string, over: Partial<ClientCharge> = {}): ClientCharge => ({
    id, clientId: 'c-1', kind: 'monthly', month: `${dueDate.slice(0, 7)}-01`, description: null, amount: 1000, dueDate, ...over,
  })
  const pay = (id: string, chargeId: string, amount: number): ClientPayment => ({
    id, chargeId, clientId: 'c-1', amount, paidOn: today, method: 'cash', note: 'At the gym',
  })
  const fee: ClientFee = { clientId: 'c-1', amount: null, dueDay: null, startMonth: '2026-01-01', paused: false }

  beforeEach(() => {
    useClientDetailStore.setState({
      clientId: 'c-1', plans: [], routines: [], sessions: [], loading: false, error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('lists the client\'s charges newest first, with their state and payments', () => {
    setPayments({
      settings: settings({ defaultFee: 1000, graceDays: 5 }),
      fees: { 'c-1': fee },
      charges: [
        charge('late', addDays(today, -20)),
        charge('soon', addDays(today, 3)),
        charge('later', addDays(today, 30)),
        charge('other', addDays(today, -20), { clientId: 'c-2' }),
      ],
      payments: [pay('p1', 'late', 400)],
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    const rows = screen.getAllByTestId('charge')
    expect(rows).toHaveLength(3)
    expect(within(rows[0]!).getByText('Upcoming')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Due')).toBeInTheDocument()
    expect(within(rows[2]!).getByText('Overdue')).toBeInTheDocument()
    expect(within(rows[2]!).getByText(/Partly paid · ARS\s600 left/)).toBeInTheDocument()
    expect(within(rows[2]!).getByTestId('payment')).toHaveTextContent(/ARS\s400.*Cash.*At the gym/)
    // A charge with payments can't be removed; the others can
    expect(within(rows[2]!).queryByRole('button', { name: 'Remove charge' })).not.toBeInTheDocument()
    expect(within(rows[1]!).getByRole('button', { name: 'Remove charge' })).toBeInTheDocument()
  })

  it('records a payment for what is left, and shows a refusal', async () => {
    setPayments({ settings: settings(), fees: { 'c-1': fee }, charges: [charge('late', addDays(today, -20))], payments: [pay('p1', 'late', 400)] })
    usePaymentStore.setState({
      recordPayment: vi.fn().mockRejectedValueOnce(new AppError('paymentTooLarge', 'x')).mockResolvedValue(undefined),
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    fireEvent.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(screen.getByLabelText('Amount (ARS)')).toHaveValue(600)
    expect(screen.getByLabelText('Paid on')).toHaveValue(today)
    fireEvent.change(screen.getByLabelText('Method'), { target: { value: 'mercado_pago' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("That's more than what's left on this charge")
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save payment' })).not.toBeInTheDocument())
    expect(usePaymentStore.getState().recordPayment).toHaveBeenLastCalledWith(
      { chargeId: 'late', amount: 600, paidOn: today, method: 'mercado_pago', note: '' }, 600
    )
  })

  it('edits a payment (it may grow up to the charge) and removes one after asking', async () => {
    setPayments({ settings: settings(), fees: { 'c-1': fee }, charges: [charge('late', addDays(today, -20))], payments: [pay('p1', 'late', 400)] })
    renderAt('/trainer/clients/c-1?tab=payments')
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText('Amount (ARS)'), { target: { value: '450' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
    await waitFor(() =>
      expect(usePaymentStore.getState().updatePayment).toHaveBeenCalledWith('p1', expect.objectContaining({ amount: 450 }), 1000)
    )
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByText('Remove this payment?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(usePaymentStore.getState().deletePayment).toHaveBeenCalledWith('p1'))
  })

  it('removes an unpaid charge after asking', async () => {
    setPayments({ settings: settings(), fees: { 'c-1': fee }, charges: [charge('soon', addDays(today, 3))] })
    renderAt('/trainer/clients/c-1?tab=payments')
    fireEvent.click(screen.getByRole('button', { name: 'Remove charge' }))
    expect(screen.getByText(/Remove this charge\? It won't be charged again/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(usePaymentStore.getState().deleteCharge).toHaveBeenCalledWith('soon'))
  })

  it('says when there are no charges yet', () => {
    setPayments({ settings: settings() })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(screen.getByText(/No charges yet/)).toBeInTheDocument()
  })

  it('the roster shows each current client\'s standing', () => {
    setPayments({
      settings: settings(),
      fees: { 'c-1': fee },
      charges: [charge('late', addDays(today, -20)), charge('soon', addDays(today, 3))],
      payments: [pay('p1', 'late', 400)],
    })
    renderAt('/trainer/clients')
    expect(usePaymentStore.getState().fetch).toHaveBeenCalled()
    const badges = screen.getAllByTestId('client-standing')
    expect(badges.map((b) => b.textContent)).toEqual([expect.stringMatching(/^Overdue · ARS\s1,600$/), 'No fee'])
  })
})

describe('the Payments page groups (P42.3)', () => {
  const today = localDate(new Date())
  const charge = (id: string, clientId: string, dueDate: string, amount = 1000): ClientCharge => ({
    id, clientId, kind: 'monthly', month: `${dueDate.slice(0, 7)}-01`, description: null, amount, dueDate,
  })
  const fee = (clientId: string): ClientFee => ({ clientId, amount: null, dueDay: null, startMonth: '2026-01-01', paused: false })

  beforeEach(() => {
    useTrainerClientsStore.setState({
      clients: [
        link(),
        link({ id: 'l-2', clientId: 'c-2', clientName: 'Ana Diaz' }),
        link({ id: 'l-3', clientId: 'c-3', clientName: 'Old Client', status: 'archived' }),
        link({ id: 'l-5', clientId: 'c-5', clientName: 'Bruno Paz' }),
        link({ id: 'l-6', clientId: 'c-6', clientName: 'Carla Ruiz' }),
      ],
    })
    setPayments({
      settings: settings({ defaultFee: 1000, graceDays: 5 }),
      fees: { 'c-1': fee('c-1'), 'c-2': fee('c-2'), 'c-3': fee('c-3'), 'c-5': fee('c-5') },
      charges: [
        charge('m-old', 'c-1', addDays(today, -40)),
        charge('m-new', 'c-1', addDays(today, -10)),
        charge('a-1', 'c-2', addDays(today, -20)),
        charge('o-1', 'c-3', addDays(today, -60), 800),
        charge('b-1', 'c-5', addDays(today, 2)),
      ],
      payments: [{ id: 'p1', chargeId: 'm-old', clientId: 'c-1', amount: 250, paidOn: today, method: 'cash', note: null }],
    })
  })

  const group = (name: string) => screen.getByRole('region', { name })
  const names = (name: string) => within(group(name)).getAllByTestId('payment-row').map((r) => r.textContent?.split(/Left|Was due|Due|ARS|No fee/)[0])

  it('groups clients by urgency, with the totals of each group', () => {
    renderAt('/trainer/payments')
    expect(screen.getAllByTestId('payment-group').map((g) => g.dataset.kind)).toEqual(['overdue', 'due', 'none'])
    // Most overdue first; a client who left is still listed while they owe
    expect(names('Overdue')).toEqual(['Old Client', 'Maria Lopez', 'Ana Diaz'])
    expect(within(group('Overdue')).getByText(/^3 clients · ARS\s3,550 owed$/)).toBeInTheDocument()
    expect(within(group('Overdue')).getAllByTestId('row-owed').map((o) => o.textContent)).toEqual([
      expect.stringMatching(/^ARS\s800$/), expect.stringMatching(/^ARS\s1,750$/), expect.stringMatching(/^ARS\s1,000$/),
    ])
    expect(within(group('Overdue')).getByText('Left')).toBeInTheDocument()
    expect(names('Due')).toEqual(['Bruno Paz'])
    expect(within(group('Due')).getByText(/^1 client · ARS\s1,000 owed$/)).toBeInTheDocument()
    expect(names('No fee')).toEqual(['Carla Ruiz'])
    expect(within(group('No fee')).getByText(/^1 client$/)).toBeInTheDocument()
  })

  it('records a payment on the oldest open charge, and the client moves without a reload', async () => {
    usePaymentStore.setState({
      recordPayment: vi.fn(async (input) => {
        usePaymentStore.setState((s) => ({ payments: [...s.payments, { id: 'p2', clientId: 'c-5', note: null, ...input }] }))
      }),
    })
    renderAt('/trainer/payments')
    const bruno = within(group('Due')).getByTestId('payment-row')
    fireEvent.click(within(bruno).getByRole('button', { name: 'Record payment' }))
    expect(within(bruno).getByText(/^For .* · ARS\s1,000 left$/)).toBeInTheDocument()
    expect(within(bruno).getByLabelText('Amount (ARS)')).toHaveValue(1000)
    fireEvent.click(within(bruno).getByRole('button', { name: 'Save payment' }))

    await waitFor(() => expect(screen.queryByRole('region', { name: 'Due' })).not.toBeInTheDocument())
    expect(usePaymentStore.getState().recordPayment).toHaveBeenCalledWith(
      { chargeId: 'b-1', amount: 1000, paidOn: today, method: 'transfer', note: '' }, 1000
    )
    expect(names('Paid up')).toEqual(['Bruno Paz'])
  })

  it('pays what is left on Maria\'s oldest month first', () => {
    renderAt('/trainer/payments')
    const maria = within(group('Overdue')).getAllByTestId('payment-row')[1]!
    fireEvent.click(within(maria).getByRole('button', { name: 'Record payment' }))
    expect(within(maria).getByLabelText('Amount (ARS)')).toHaveValue(750)
  })
})

describe('extra charges (P42.4)', () => {
  const today = localDate(new Date())
  const extra = (id: string, dueDate: string, over: Partial<ClientCharge> = {}): ClientCharge => ({
    id, clientId: 'c-1', kind: 'extra', month: null, description: 'Extra session', amount: 300, dueDate, ...over,
  })

  beforeEach(() => {
    useClientDetailStore.setState({
      clientId: 'c-1', plans: [], routines: [], sessions: [], loading: false, error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('adds an extra charge from the client\'s tab, and shows a refusal', async () => {
    setPayments({ settings: settings() })
    usePaymentStore.setState({
      addExtraCharge: vi.fn().mockRejectedValueOnce(new AppError('chargeDescriptionRequired', 'x')).mockResolvedValue(undefined),
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    fireEvent.click(screen.getByRole('button', { name: 'Add extra charge' }))
    const form = screen.getByRole('form', { name: 'Add extra charge' })
    expect(within(form).getByLabelText('Due date')).toHaveValue(today)
    fireEvent.change(within(form).getByLabelText('Amount (ARS)'), { target: { value: '300' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Add charge' }))
    expect(await within(form).findByRole('alert')).toHaveTextContent('Say what the charge is for')

    fireEvent.change(within(form).getByLabelText("What it's for"), { target: { value: 'Extra session' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Add charge' }))
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Add extra charge' })).not.toBeInTheDocument())
    expect(usePaymentStore.getState().addExtraCharge).toHaveBeenLastCalledWith({
      clientId: 'c-1', description: 'Extra session', amount: 300, dueDate: today,
    })
  })

  it('a client who left can\'t get a new charge', () => {
    useTrainerClientsStore.setState({ clients: [link({ status: 'archived', endedAt: '2026-12-20T00:00:00Z' })] })
    setPayments({ settings: settings() })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(screen.queryByRole('button', { name: 'Add extra charge' })).not.toBeInTheDocument()
  })

  it('an extra charge is listed, paid and removed like a month', () => {
    setPayments({ settings: settings({ graceDays: 5 }), charges: [extra('x1', addDays(today, -20))] })
    renderAt('/trainer/clients/c-1?tab=payments')
    const row = screen.getByTestId('charge')
    expect(row).toHaveTextContent(/^Extra sessionExtra/)
    expect(within(row).getByText('Overdue')).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Record payment' })).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Remove charge' })).toBeInTheDocument()
  })

  it('counts on the Payments page, even for a client with no fee', () => {
    setPayments({
      settings: settings({ graceDays: 5 }),
      charges: [extra('x1', addDays(today, -20)), extra('x2', addDays(today, -20), { clientId: 'c-2', description: 'Shirt', amount: 50 })],
      payments: [{ id: 'p1', chargeId: 'x1', clientId: 'c-1', amount: 100, paidOn: today, method: 'cash', note: null }],
    })
    renderAt('/trainer/payments')
    const overdue = screen.getByRole('region', { name: 'Overdue' })
    expect(within(overdue).getByText(/^2 clients · ARS\s250 owed$/)).toBeInTheDocument()
    fireEvent.click(within(overdue).getAllByRole('button', { name: 'Record payment' })[0]!)
    expect(within(overdue).getByText(/^For Extra session · ARS\s200 left$/)).toBeInTheDocument()
  })
})

describe('claims for the coach (P42.5)', () => {
  const today = localDate(new Date())
  const charge = (id: string, clientId: string, dueDate: string): ClientCharge => ({
    id, clientId, kind: 'monthly', month: `${dueDate.slice(0, 7)}-01`, description: null, amount: 1000, dueDate,
  })
  const claim = (chargeId: string, clientId: string, over: Partial<ClientPaymentClaim> = {}): ClientPaymentClaim => ({
    id: `k-${chargeId}`, chargeId, clientId, amount: 1000, paidOn: today, note: 'From my bank', status: 'pending', ...over,
  })
  const fee = (clientId: string): ClientFee => ({ clientId, amount: null, dueDay: null, startMonth: '2026-01-01', paused: false })

  beforeEach(() => {
    useClientDetailStore.setState({
      clientId: 'c-1', plans: [], routines: [], sessions: [], loading: false, error: null,
      loadClient: vi.fn().mockResolvedValue(undefined),
    })
  })

  it('the Payments page groups a claimed client as waiting, and the coach confirms it', async () => {
    setPayments({
      settings: settings({ defaultFee: 1000, graceDays: 5 }),
      fees: { 'c-1': fee('c-1'), 'c-2': fee('c-2') },
      charges: [charge('m1', 'c-1', addDays(today, -20)), charge('a1', 'c-2', addDays(today, -20))],
      claims: [claim('m1', 'c-1')],
    })
    renderAt('/trainer/payments')
    expect(screen.getAllByTestId('payment-group').map((g) => g.dataset.kind)).toEqual(['overdue', 'waiting'])
    const waiting = screen.getByRole('region', { name: 'Waiting for confirmation' })
    expect(within(waiting).getByText(/^1 client · ARS\s1,000 owed$/)).toBeInTheDocument()
    const review = within(waiting).getByTestId('claim')
    expect(review).toHaveTextContent(/Says they paid ARS\s1,000 on .*From my bank/)
    fireEvent.click(within(review).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(usePaymentStore.getState().decideClaim).toHaveBeenCalledWith('k-m1', true))
  })

  it('the client tab shows the claim on its charge; rejecting asks the store', async () => {
    setPayments({
      settings: settings({ graceDays: 5 }), fees: { 'c-1': fee('c-1') },
      charges: [charge('m1', 'c-1', addDays(today, -20))], claims: [claim('m1', 'c-1', { amount: 400 })],
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    const row = screen.getByTestId('charge')
    expect(within(row).getByText('Waiting for confirmation')).toBeInTheDocument()
    fireEvent.click(within(row).getByRole('button', { name: 'Not received' }))
    await waitFor(() => expect(usePaymentStore.getState().decideClaim).toHaveBeenCalledWith('k-m1', false))
  })

  it('shows why a confirmation failed', async () => {
    setPayments({
      settings: settings({ graceDays: 5 }), fees: { 'c-1': fee('c-1') },
      charges: [charge('m1', 'c-1', addDays(today, -20))], claims: [claim('m1', 'c-1')],
    })
    usePaymentStore.setState({ decideClaim: vi.fn().mockRejectedValue(new AppError('paymentTooLarge', 'x')) })
    renderAt('/trainer/clients/c-1?tab=payments')
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("That's more than what's left on this charge")
  })

  it('a rejected claim leaves the charge as it was', () => {
    setPayments({
      settings: settings({ graceDays: 5 }), fees: { 'c-1': fee('c-1') },
      charges: [charge('m1', 'c-1', addDays(today, -20))], claims: [claim('m1', 'c-1', { status: 'rejected' })],
    })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(within(screen.getByTestId('charge')).getByText('Overdue')).toBeInTheDocument()
    expect(screen.queryByTestId('claim')).not.toBeInTheDocument()
  })
})


describe('income and statistics (P42.6)', () => {
  const today = localDate(new Date())
  const month = monthStart(new Date())
  const data = {
    settings: settings({ graceDays: 28 }),
    fees: { 'c-1': { clientId: 'c-1', amount: null, dueDay: null, startMonth: month, paused: false } },
    charges: [{ id: 'ch', clientId: 'c-1', kind: 'monthly' as const, month, description: null, amount: 40000, dueDate: today }],
    payments: [{ id: 'p', chargeId: 'ch', clientId: 'c-1', amount: 15000, paidOn: today, method: 'cash' as const, note: null }],
  }
  const tile = (label: string) => screen.getByText(label).parentElement!

  it('shows this month, the expected income and the months table', () => {
    setPayments(data)
    renderAt('/trainer/payments')
    expect(tile('Collected this month')).toHaveTextContent(/15,000.*40,000 due this month/)
    expect(tile('Expected per month')).toHaveTextContent(/40,000.*1 paying client · .*40,000 on average/)
    expect(tile('Paid on time')).toHaveTextContent('No payments to compare yet')
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(7) // the header and 6 months
    expect(rows[1]).toHaveTextContent(/15,00010$/) // income, 1 new, 0 lost
  })

  it('shows no figures before there is anything to count, or before the clients load', () => {
    setPayments({ settings: settings() })
    const { unmount } = renderAt('/trainer/payments')
    expect(screen.queryByText('Collected this month')).not.toBeInTheDocument()
    unmount()
    setPayments(data)
    useTrainerClientsStore.setState({ hasFetched: false })
    renderAt('/trainer/payments')
    expect(screen.queryByText('Collected this month')).not.toBeInTheDocument()
  })
})

describe('WhatsApp reminder (P42.7)', () => {
  const today = localDate(new Date())
  const charge = (clientId: string): ClientCharge => ({
    id: `ch-${clientId}`, clientId, kind: 'extra', month: null, description: 'Extra session', amount: 5000, dueDate: addDays(today, -40),
  })

  it('previews the message on the Payments page, switches its language and links to WhatsApp', () => {
    setPayments({ settings: settings(), charges: [charge('c-1')] })
    renderAt('/trainer/payments')
    // Ana owes nothing: only Maria can be reminded
    fireEvent.click(screen.getByRole('button', { name: 'Remind' }))
    expect(screen.getByTestId('reminder-text')).toHaveTextContent(/^Hi Maria! .*Extra session: ARS\s5,000 .*juan\.mp/)
    fireEvent.click(screen.getByRole('radio', { name: 'Español' }))
    expect(screen.getByTestId('reminder-text')).toHaveTextContent(/^¡Hola, Maria!/)
    const link = screen.getByRole('link', { name: 'Open WhatsApp' })
    expect(new URL(link.getAttribute('href')!).searchParams.get('text')).toMatch(/^¡Hola, Maria!/)

    // One panel at a time
    fireEvent.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(screen.queryByTestId('reminder-text')).not.toBeInTheDocument()
  })

  it('is on the client\'s Payments tab too, only while they owe', () => {
    useClientDetailStore.setState({
      clientId: 'c-1', plans: [], routines: [], sessions: [], loading: false, error: null, loadClient: vi.fn().mockResolvedValue(undefined),
    })
    setPayments({ settings: settings({ paymentAlias: null }), charges: [charge('c-1')] })
    const { unmount } = renderAt('/trainer/clients/c-1?tab=payments')
    fireEvent.click(screen.getByRole('button', { name: 'Remind' }))
    expect(screen.getByText(/Add your payment details in Payment settings/)).toBeInTheDocument()
    unmount()
    setPayments({ settings: settings() })
    renderAt('/trainer/clients/c-1?tab=payments')
    expect(screen.queryByRole('button', { name: 'Remind' })).not.toBeInTheDocument()
  })
})
