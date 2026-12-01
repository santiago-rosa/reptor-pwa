import { useEffect } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useProfileStore } from '../stores/profileStore'

/** Keeps the cached `UserProfile` in sync with the signed-in user. */
export const useProfileSync = () => {
  const userId = useAuthStore((state) => state.user?.id ?? null)

  useEffect(() => {
    if (userId) {
      void useProfileStore.getState().fetchProfile(userId)
    }
  }, [userId])
}
