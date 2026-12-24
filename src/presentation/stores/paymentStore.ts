import { create } from 'zustand'
import type { ClientFee, ClientFeeInput, PaymentSettings, PaymentSettingsInput } from '@/domain/entities/ClientPayments'
import { GetPaymentSettings, SavePaymentSettings } from '@/domain/usecases/ManagePaymentSettings'
import { GetClientFees, RemoveClientFee, SetClientFee } from '@/domain/usecases/ManageClientFees'
import { SupabasePaymentRepository } from '@/infrastructure/supabase/repositories/SupabasePaymentRepository'
import { supabase } from '@/infrastructure/supabase/client'

/**
 * The coach's client payments (Epic 42): their payment settings and every client's fee.
 * Online-only, never persisted, cleared on sign-out.
 */
export interface PaymentState {
  /** Null until saved (or until loaded) */
  settings: PaymentSettings | null
  /** By client id */
  fees: Record<string, ClientFee>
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
  reset: () => void
}

export interface PaymentUseCases {
  getSettings: GetPaymentSettings
  saveSettings: SavePaymentSettings
  getFees: GetClientFees
  setFee: SetClientFee
  removeFee: RemoveClientFee
}

const initialState = { settings: null, fees: {}, loaded: false, loading: false, error: null }

export const createPaymentStore = (usecases: PaymentUseCases) => {
  // Answers that arrive after a sign-out are dropped
  let generation = 0
  return create<PaymentState>()((set) => ({
    ...initialState,

    fetch: async () => {
      const mine = generation
      set({ loading: true, error: null })
      try {
        const [settings, fees] = await Promise.all([usecases.getSettings.execute(), usecases.getFees.execute()])
        if (mine !== generation) return
        set({ settings, fees: Object.fromEntries(fees.map((f) => [f.clientId, f])), loaded: true, loading: false })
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
      if (mine === generation) set((s) => ({ fees: { ...s.fees, [fee.clientId]: fee } }))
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
})
