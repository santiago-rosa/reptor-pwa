import { create } from 'zustand'

/**
 * A new version of the app is downloaded and waiting (2026-12-17). Not per user and never
 * persisted: it describes this page, not the account. `apply` reloads into the new version.
 */
export interface AppUpdateState {
  ready: boolean
  apply: (() => void) | null
  setReady: (apply: () => void) => void
}

export const useAppUpdateStore = create<AppUpdateState>()((set) => ({
  ready: false,
  apply: null,
  setReady: (apply) => set({ ready: true, apply }),
}))
