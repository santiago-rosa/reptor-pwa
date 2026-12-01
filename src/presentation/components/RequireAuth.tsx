import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useEffect } from 'react';
import { useProfileSync } from '../hooks/useProfileSync';

export const RequireAuth = () => {
  const { user, loading, _hasHydrated, loadSession } = useAuthStore();
  useProfileSync();

  // Load session once storage has hydrated if no cached user exists
  useEffect(() => {
    if (_hasHydrated && !user && !loading) {
      loadSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [_hasHydrated]);

  if (!_hasHydrated || loading) return null; // optional spinner or placeholder
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
};
