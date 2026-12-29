import { forgetAthletePath } from '../utils/modeMemory';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { supabase } from '../../infrastructure/supabase/client';
import { useWorkoutSessionStore } from './workoutSessionStore';
import { useWorkoutHistoryStore } from './workoutHistoryStore';
import { useRoutineStore } from './routineStore';
import { usePlanStore } from './planStore';
import { useRoutineDraftStore } from './routineDraftStore';
import { useOfflineQueueStore } from './offlineQueueStore';
import { useProfileStore } from './profileStore';
import { useTrainerConnectionsStore } from './trainerConnectionsStore';
import { useTrainerClientsStore } from './trainerClientsStore';
import { useClientDetailStore } from './clientDetailStore';
import { useTemplateStore } from './templateStore';
import { useExerciseStore } from './exerciseStore';
import { useAdminStore } from './adminStore';
import { useOrganizationStore } from './organizationStore';
import { useGymMemberStore } from './gymMemberStore';
import { useGymTemplateStore } from './gymTemplateStore';
import { useGymDashboardStore } from './gymDashboardStore';
import { usePaymentStore } from './paymentStore';
import { useMyPaymentsStore } from './myPaymentsStore';
import { idbStorage } from './idbStorage';
import { authRedirectUrl } from '../utils/authOptions';

export const resetUserStores = () => {
  useWorkoutSessionStore.getState().discard();
  useWorkoutHistoryStore.setState({ sessions: [], selectedSession: null, error: null, hasFetched: false, lastFetchedAt: null });
  useRoutineStore.setState({ routines: [], error: null, hasFetched: false, lastFetchedAt: null });
  usePlanStore.setState({ plans: [], error: null, hasFetched: false, lastFetchedAt: null });
  useRoutineDraftStore.getState().reset();
  useOfflineQueueStore.getState().clear();
  useProfileStore.getState().reset();
  useTrainerConnectionsStore.getState().reset();
  useTrainerClientsStore.getState().reset();
  useClientDetailStore.getState().reset();
  useTemplateStore.getState().reset();
  // Holds the user's (and their coaches' and clients') custom exercises since P23.2
  useExerciseStore.getState().reset();
  useAdminStore.getState().reset();
  useOrganizationStore.getState().reset();
  useGymMemberStore.getState().reset();
  useGymTemplateStore.getState().reset();
  useGymDashboardStore.getState().reset();
  usePaymentStore.getState().reset();
  useMyPaymentsStore.getState().reset();
  forgetAthletePath();
};

export interface AuthState {
  user: any | null;
  loading: boolean;
  error: string | null;
  _hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  signInWithGoogle: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves to `needsConfirmation: true` when Supabase requires email confirmation (no session yet). */
  signUp: (email: string, password: string) => Promise<{ ok: boolean; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  loadSession: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      loading: false,
      error: null,
      _hasHydrated: false,

      setHasHydrated: (hydrated: boolean) => {
        set({ _hasHydrated: hydrated });
      },

  signInWithGoogle: async () => {
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirectUrl() },
    });
    if (error) {
      set({ error: error.message, loading: false });
    } else {
      // Supabase redirects; we stop loading. Session will be loaded on return.
      set({ loading: false });
    }
  },

  signIn: async (email: string, password: string) => {
    set({ loading: true, error: null });
    const { error, data } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      set({ error: error.message, loading: false });
    } else {
      const newUser = data.user ?? null;
      if (get().user && newUser?.id !== get().user?.id) {
        resetUserStores();
      }
      set({ user: newUser, loading: false });
    }
  },

  signUp: async (email: string, password: string) => {
    set({ loading: true, error: null });
    const { error, data } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: authRedirectUrl() },
    });
    if (error) {
      set({ error: error.message, loading: false });
      return { ok: false, needsConfirmation: false };
    }
    // With email confirmation on, Supabase returns a user but no session:
    // the account can't be used until the link is clicked, so stay signed out.
    if (!data.session) {
      set({ loading: false });
      return { ok: true, needsConfirmation: true };
    }
    const newUser = data.session.user;
    if (get().user && newUser.id !== get().user?.id) {
      resetUserStores();
    }
    set({ user: newUser, loading: false });
    return { ok: true, needsConfirmation: false };
  },

  signOut: async () => {
    set({ loading: true });
    const { error } = await supabase.auth.signOut();
    resetUserStores();
    if (error) {
      set({ error: error.message, loading: false });
    } else {
      set({ user: null, loading: false });
    }
  },

  loadSession: async () => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        // Preserve cached user if offline / network error
        if (get().user) {
          set({ loading: false, error: null });
        } else {
          set({ error: error.message, loading: false });
        }
        return;
      }
      const newUser = data.session?.user ?? null;
      if (!newUser && typeof navigator !== 'undefined' && !navigator.onLine && get().user) {
        set({ loading: false });
        return;
      }
      if (get().user && newUser?.id !== get().user?.id) {
        resetUserStores();
      }
      set({ user: newUser, loading: false, error: null });
    } catch (err) {
      if (get().user) {
        set({ loading: false, error: null });
      } else {
        const message = err instanceof Error ? err.message : 'Failed to load session';
        set({ error: message, loading: false });
      }
    }
  },

  refreshSession: async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        if (get().user) {
          set({ loading: false });
        }
        return;
      }
      const newUser = data.session?.user ?? null;
      if (!newUser && typeof navigator !== 'undefined' && !navigator.onLine && get().user) {
        set({ loading: false });
        return;
      }
      if (get().user && newUser?.id !== get().user?.id) {
        resetUserStores();
      }
      set({ user: newUser, loading: false });
    } catch {
      if (get().user) {
        set({ loading: false });
      }
    }
  },
    }),
    {
      name: 'auth-cache',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({ user: state.user } as AuthState),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Listen to Supabase auth events to keep stores clean across auth state changes
if (supabase?.auth?.onAuthStateChange) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      resetUserStores();
      useAuthStore.setState({ user: null, loading: false });
    } else if (session?.user) {
      const currentUser = useAuthStore.getState().user;
      if (currentUser && currentUser.id !== session.user.id) {
        resetUserStores();
      }
      useAuthStore.setState({ user: session.user, loading: false });
    }
  });
}
