import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MyPayments } from '../MyPayments'
import { useMyPaymentsStore } from '../../stores/myPaymentsStore'
import { useAuthStore } from '../../stores/authStore'
import { AppError } from '@/domain/errors'
import { addDays, localDate, type CoachPaymentDetails, type MyCharge } from '@/domain/entities/ClientPayments'

const today = localDate(new Date())

const coach = (over: Partial<CoachPaymentDetails> = {}): CoachPaymentDetails => ({
  coachId: 'k1', coachName: 'Coach K', currency: 'ARS', paymentAlias: 'coach.k.mp', paymentHolder: 'K Holder',
  paymentInstructions: 'Cash at the gym works too', graceDays: 5, ...over,
})
const mine = (id: string, dueDate: string, over: Partial<MyCharge> = {}): MyCharge => ({
  id, coachId: 'k1', kind: 'monthly', month: `${dueDate.slice(0, 7)}-01`, description: null, amount: 40000, dueDate, paid: 0, claim: null, ...over,
})

const setMine = (charges: MyCharge[], coaches: CoachPaymentDetails[] = [coach()]) =>
  useMyPaymentsStore.setState({
    charges, coaches, loaded: true, error: null,
    fetch: vi.fn().mockResolvedValue(undefined),
    claim: vi.fn().mockResolvedValue(undefined),
    withdraw: vi.fn().mockResolvedValue(undefined),
  })

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'c' } as never })
})

describe('the client\'s payment cards (P42.5)', () => {
  it('shows nothing without charges, and loads when online', () => {
    setMine([], [])
    const { container } = render(<MyPayments />)
    expect(container).toBeEmptyDOMElement()
    expect(useMyPaymentsStore.getState().fetch).toHaveBeenCalled()
  })

  it('one card per coach, with what is owed and each charge\'s state', () => {
    setMine(
      [mine('m1', addDays(today, -20), { paid: 10000 }), mine('x1', addDays(today, 3), { kind: 'extra', month: null, description: 'Extra session', amount: 5000 })],
      [coach()]
    )
    render(<MyPayments />)
    const card = screen.getByRole('article', { name: 'Coach K' })
    expect(within(card).getByText(/^You owe ARS\s35,000$/)).toBeInTheDocument()
    const rows = within(card).getAllByTestId('my-charge')
    expect(rows[0]).toHaveTextContent(/ARS\s30,000 · Due .* · Partly paid.*Overdue/)
    expect(rows[1]).toHaveTextContent(/^Extra session.*DueI paid$/)
  })

  it('Pay now shows the coach\'s details, each with a copy button', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    setMine([mine('m1', addDays(today, -20))])
    render(<MyPayments />)
    fireEvent.click(screen.getByRole('button', { name: 'Pay now' }))
    const details = screen.getByTestId('pay-details')
    expect(details).toHaveTextContent(/Transfer to.*coach\.k\.mp.*K Holder.*ARS\s40,000.*Cash at the gym works too/)
    fireEvent.click(within(details).getByRole('button', { name: 'Copy: Transfer to' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('coach.k.mp'))
    fireEvent.click(within(details).getByRole('button', { name: 'Copy: Amount' }))
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('40000'))
    expect(await within(details).findAllByText('Copied')).not.toHaveLength(0)
  })

  it('a coach without payment details: ask them', () => {
    setMine([mine('m1', addDays(today, -20))], [coach({ paymentAlias: null, paymentHolder: null, paymentInstructions: null })])
    render(<MyPayments />)
    fireEvent.click(screen.getByRole('button', { name: 'Pay now' }))
    expect(screen.getByText("Coach K hasn't added payment details yet. Ask them how to pay.")).toBeInTheDocument()
  })

  it('I paid sends a claim for what is left, and shows a refusal', async () => {
    setMine([mine('m1', addDays(today, -20), { paid: 10000 })])
    useMyPaymentsStore.setState({
      claim: vi.fn().mockRejectedValueOnce(new AppError('paymentTooLarge', 'x')).mockResolvedValue(undefined),
    })
    render(<MyPayments />)
    fireEvent.click(screen.getByRole('button', { name: 'I paid' }))
    const form = screen.getByRole('form', { name: 'I paid' })
    expect(within(form).getByLabelText('Amount (ARS)')).toHaveValue(30000)
    expect(within(form).getByLabelText('Paid on')).toHaveValue(today)
    fireEvent.change(within(form).getByLabelText('Note for your trainer (optional)'), { target: { value: 'Sent from my bank' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Tell my trainer' }))
    expect(await within(form).findByRole('alert')).toHaveTextContent("That's more than what's left on this charge")
    fireEvent.click(within(form).getByRole('button', { name: 'Tell my trainer' }))
    await waitFor(() => expect(screen.queryByRole('form', { name: 'I paid' })).not.toBeInTheDocument())
    expect(useMyPaymentsStore.getState().claim).toHaveBeenLastCalledWith(
      { chargeId: 'm1', amount: 30000, paidOn: today, note: 'Sent from my bank' }, 30000
    )
  })

  it('a pending claim waits for the coach and can be undone', async () => {
    setMine([mine('m1', addDays(today, -20), { claim: { id: 'kl', amount: 40000, paidOn: today, note: null, status: 'pending' } })])
    render(<MyPayments />)
    const card = screen.getByRole('article', { name: 'Coach K' })
    expect(within(card).getAllByText('Waiting for confirmation')).toHaveLength(2)
    expect(within(card).getByText(/You said you paid ARS\s40,000 on .*Waiting for your trainer to confirm/)).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'I paid' })).not.toBeInTheDocument()
    fireEvent.click(within(card).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(useMyPaymentsStore.getState().withdraw).toHaveBeenCalledWith('kl'))
  })

  it('a rejected claim says so, and the client can tell the coach again', () => {
    setMine([mine('m1', addDays(today, -20), { claim: { id: 'kl', amount: 40000, paidOn: today, note: null, status: 'rejected' } })])
    render(<MyPayments />)
    expect(screen.getByText(/Your trainer couldn't confirm your payment of ARS\s40,000/)).toBeInTheDocument()
    expect(screen.getByText('Overdue', { selector: 'li span' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'I paid' })).toBeInTheDocument()
  })

  it('only upcoming: shows what is next', () => {
    setMine([mine('m1', addDays(today, 20))])
    render(<MyPayments />)
    expect(screen.getByText(/^Next: ARS\s40,000$/)).toBeInTheDocument()
  })
})
