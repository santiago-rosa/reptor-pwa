import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useEffect } from 'react';
import { useProfileSync } from '../hooks/useProfileSync';
import {
  clearPostLoginRedirect,
  peekPostLoginRedirect,
  rememberPostLoginRedirect,
} from '../utils/postLoginRedirect';

export const RequireAuth = () => {
  const { user, loading, _hasHydrated, loadSession } = useAuthStore();
  const location = useLocation();
  useProfileSync();

  // Load session once storage has hydrated if no cached user exists
  useEffect(() => {
    if (_hasHydrated && !user && !loading) {
      loadSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [_hasHydrated]);

  const pendingRedirect = user ? peekPostLoginRedirect() : null;

  // Arrived at the remembered deep link: forget it
  useEffect(() => {
    if (user && pendingRedirect === location.pathname) {
      clearPostLoginRedirect();
    }
  }, [user, pendingRedirect, location.pathname]);

  if (!_hasHydrated || loading) return null; // optional spinner or placeholder
  if (!user) {
    rememberPostLoginRedirect(location.pathname);
    return <Navigate to="/login" replace />;
  }
  if (pendingRedirect && pendingRedirect !== location.pathname) {
    return <Navigate to={pendingRedirect} replace />;
  }
  return <Outlet />;
};
