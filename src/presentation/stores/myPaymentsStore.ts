import { create } from 'zustand'
import { localDate, type ClaimInput, type CoachPaymentDetails, type MyCharge } from '@/domain/entities/ClientPayments'
import { ClaimPayment, LoadMyCharges, WithdrawPaymentClaim } from '@/domain/usecases/ManageClientCharges'
import { SupabasePaymentRepository } from '@/infrastructure/supabase/repositories/SupabasePaymentRepository'
import { supabase } from '@/infrastructure/supabase/client'

/** What the signed-in client owes their coaches (P42.5). Never persisted; cleared on sign-out. */
export interface MyPaymentsState {
  charges: MyCharge[]
  coaches: CoachPaymentDetails[]
  loaded: boolean
  error: string | null
  fetch: () => Promise<void>
  /** `left`: what the charge still owes. Throws so the form can show the error */
  claim: (input: ClaimInput, left?: number) => Promise<void>
  /** Throws for the caller */
  withdraw: (claimId: string) => Promise<void>
  reset: () => void
}

export interface MyPaymentsUseCases {
  load: LoadMyCharges
  claim: ClaimPayment
  withdraw: WithdrawPaymentClaim
  /** The viewer's local date; injectable for tests */
  today?: () => string
}

const initialState = { charges: [], coaches: [], loaded: false, error: null }

export const createMyPaymentsStore = (usecases: MyPaymentsUseCases) => {
  // Answers that arrive after a sign-out are dropped
  let generation = 0
  const today = usecases.today ?? (() => localDate(new Date()))
  return create<MyPaymentsState>()((set, get) => ({
    ...initialState,

    fetch: async () => {
      const mine = generation
      set({ error: null })
      try {
        const { charges, coaches } = await usecases.load.execute(today())
        if (mine === generation) set({ charges, coaches, loaded: true })
      } catch (err) {
        if (mine === generation) set({ error: err instanceof Error ? err.message : 'Failed to load what you owe' })
      }
    },

    claim: async (input, left) => {
      const mine = generation
      await usecases.claim.execute(input, left)
      if (mine === generation) await get().fetch()
    },

    withdraw: async (claimId) => {
      const mine = generation
      await usecases.withdraw.execute(claimId)
      if (mine === generation) await get().fetch()
    },

    reset: () => {
      generation++
      set({ ...initialState })
    },
  }))
}

const repo = new SupabasePaymentRepository(supabase)

export const useMyPaymentsStore = createMyPaymentsStore({
  load: new LoadMyCharges(repo),
  claim: new ClaimPayment(repo),
  withdraw: new WithdrawPaymentClaim(repo),
})
