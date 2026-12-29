import { create } from 'zustand'
import {
  localDate,
  type ClientCharge,
  type ClientFee,
  type ClientFeeInput,
  type ClientPayment,
  type PaymentInput,
  type PaymentSettings,
  type PaymentSettingsInput,
  type ClientPaymentClaim,
  type ExtraChargeInput,
  type RecordPaymentInput,
} from '@/domain/entities/ClientPayments'
import { GetPaymentSettings, SavePaymentSettings } from '@/domain/usecases/ManagePaymentSettings'
import { GetClientFees, RemoveClientFee, SetClientFee } from '@/domain/usecases/ManageClientFees'
import {
  AddExtraCharge,
  DecidePaymentClaim,
  DeleteClientCharge,
  DeleteClientPayment,
  LoadClientCharges,
  RecordClientPayment,
  UpdateClientPayment,
} from '@/domain/usecases/ManageClientCharges'
import { SupabasePaymentRepository } from '@/infrastructure/supabase/repositories/SupabasePaymentRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * The coach's client payments (Epic 42): their payment settings, every client's fee (P42.1), and
 * every charge and payment (P42.2; loading also creates the month's missing charges).
 * Online-only, never persisted, cleared on sign-out.
 */
export interface PaymentState {
  /** Null until saved (or until loaded) */
  settings: PaymentSettings | null
  /** By client id */
  fees: Record<string, ClientFee>
  charges: ClientCharge[]
  payments: ClientPayment[]
  /** Clients' "I paid" claims (P42.5) */
  claims: ClientPaymentClaim[]
  loaded: boolean
  loading: boolean
  error: string | null
  fetch: () => Promise<void>
  /** Throws so the form can show the error */
  saveSettings: (input: PaymentSettingsInput) => Promise<void>
  /** Throws so the form can show the error */
  setFee: (input: ClientFeeInput) => Promise<void>
  /** Throws so the form can show the error */
  removeFee: (clientId: string) => Promise<void>
  /** Reloads charges and payments, creating missing charges first */
  refreshCharges: () => Promise<void>
  /** `left`: what the charge still owes. Throws so the form can show the error */
  recordPayment: (input: RecordPaymentInput, left?: number) => Promise<void>
  /** `left`: what the charge would owe without this payment. Throws for the form */
  updatePayment: (paymentId: string, input: PaymentInput, left?: number) => Promise<void>
  /** Throws for the caller */
  deletePayment: (paymentId: string) => Promise<void>
  /** Confirms or rejects a claim, then reloads charges and payments. Throws for the caller */
  decideClaim: (claimId: string, confirm: boolean) => Promise<void>
  /** Throws so the form can show the error */
  addExtraCharge: (input: ExtraChargeInput) => Promise<void>
  /** Throws for the caller (a charge with payments is refused) */
  deleteCharge: (chargeId: string) => Promise<void>
  reset: () => void
}

export interface PaymentUseCases {
  getSettings: GetPaymentSettings
  saveSettings: SavePaymentSettings
  getFees: GetClientFees
  setFee: SetClientFee
  removeFee: RemoveClientFee
  loadCharges: LoadClientCharges
  recordPayment: RecordClientPayment
  updatePayment: UpdateClientPayment
  deletePayment: DeleteClientPayment
  deleteCharge: DeleteClientCharge
  addExtraCharge: AddExtraCharge
  decideClaim: DecidePaymentClaim
  /** The viewer's local date; injectable for tests */
  today?: () => string
}

const initialState = { settings: null, fees: {}, charges: [], payments: [], claims: [], loaded: false, loading: false, error: null }

export const createPaymentStore = (usecases: PaymentUseCases) => {
  // Answers that arrive after a sign-out are dropped
  let generation = 0
  const today = usecases.today ?? (() => localDate(new Date()))
  return create<PaymentState>()((set, get) => ({
    ...initialState,

    fetch: async () => {
      const mine = generation
      set({ loading: true, error: null })
      try {
        const [settings, fees, { charges, payments, claims }] = await Promise.all([
          usecases.getSettings.execute(),
          usecases.getFees.execute(),
          usecases.loadCharges.execute(today()),
        ])
        if (mine !== generation) return
        set({ settings, fees: Object.fromEntries(fees.map((f) => [f.clientId, f])), charges, payments, claims, loaded: true, loading: false })
      } catch (err) {
        if (mine !== generation) return
        set({ loading: false, error: err instanceof Error ? err.message : 'Failed to load payments' })
      }
    },

    saveSettings: async (input) => {
      const mine = generation
      const settings = await usecases.saveSettings.execute(input)
      if (mine === generation) set({ settings })
    },

    setFee: async (input) => {
      const mine = generation
      const fee = await usecases.setFee.execute(input)
      if (mine !== generation) return
      set((s) => ({ fees: { ...s.fees, [fee.clientId]: fee } }))
      // A new or moved fee can create (or remove) charges; the fee itself is saved either way
      await get().refreshCharges().catch(() => undefined)
    },

    removeFee: async (clientId) => {
      const mine = generation
      await usecases.removeFee.execute(clientId)
      if (mine !== generation) return
      set((s) => {
        const fees = { ...s.fees }
        delete fees[clientId]
        return { fees }
      })
    },

    refreshCharges: async () => {
      const mine = generation
      const { charges, payments, claims } = await usecases.loadCharges.execute(today())
      if (mine === generation) set({ charges, payments, claims })
    },

    recordPayment: async (input, left) => {
      const mine = generation
      const payment = await usecases.recordPayment.execute(input, left)
      if (mine === generation) set((s) => ({ payments: [...s.payments, payment] }))
    },

    updatePayment: async (paymentId, input, left) => {
      const mine = generation
      const payment = await usecases.updatePayment.execute(paymentId, input, left)
      if (mine === generation) set((s) => ({ payments: s.payments.map((p) => (p.id === paymentId ? payment : p)) }))
    },

    deletePayment: async (paymentId) => {
      const mine = generation
      await usecases.deletePayment.execute(paymentId)
      if (mine === generation) set((s) => ({ payments: s.payments.filter((p) => p.id !== paymentId) }))
    },

    decideClaim: async (claimId, confirm) => {
      const mine = generation
      await usecases.decideClaim.execute(claimId, confirm)
      if (mine !== generation) return
      // Confirming adds a payment and clears the claim: reload both from the database
      await get().refreshCharges()
    },

    addExtraCharge: async (input) => {
      const mine = generation
      const charge = await usecases.addExtraCharge.execute(input)
      if (mine === generation) set((s) => ({ charges: [...s.charges, charge] }))
    },

    deleteCharge: async (chargeId) => {
      const mine = generation
      await usecases.deleteCharge.execute(chargeId)
      if (mine === generation) set((s) => ({ charges: s.charges.filter((c) => c.id !== chargeId) }))
    },

    reset: () => {
      generation++
      set({ ...initialState })
    },
  }))
}

const repo = new SupabasePaymentRepository(supabase)
export const usePaymentStore = createPaymentStore({
  getSettings: new GetPaymentSettings(repo),
  saveSettings: new SavePaymentSettings(repo),
  getFees: new GetClientFees(repo),
  setFee: new SetClientFee(repo),
  removeFee: new RemoveClientFee(repo),
  loadCharges: new LoadClientCharges(repo),
  recordPayment: new RecordClientPayment(repo),
  updatePayment: new UpdateClientPayment(repo),
  deletePayment: new DeleteClientPayment(repo),
  deleteCharge: new DeleteClientCharge(repo),
  addExtraCharge: new AddExtraCharge(repo),
  decideClaim: new DecidePaymentClaim(repo),
})
