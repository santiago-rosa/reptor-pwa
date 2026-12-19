import { useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useT } from '../i18n/useT';
import { detectInAppBrowser } from '../utils/inAppBrowser';
import { peekPostLoginRedirect } from '../utils/postLoginRedirect';
import { InAppBrowserNotice } from './InAppBrowserNotice';

/** The page to reopen in the real browser: a remembered invite link if there is one, else this page */
const addressToReopen = (): URL => new URL(peekPostLoginRedirect() ?? `${window.location.pathname}${window.location.search}`, window.location.origin);

/**
 * Primary auth action: Google is the low-friction path, so it sits above the email form. Inside an
 * app's built-in browser (Instagram…), Google refuses to sign in, so it offers the real browser (P38.1).
 */
export const GoogleSignInButton = ({ label }: { label: string }) => {
  const { signInWithGoogle, loading } = useAuthStore();
  const [inApp] = useState(() => detectInAppBrowser());
  if (inApp) return <InAppBrowserNotice browser={inApp} url={addressToReopen()} />;
  return (
    <button
      type="button"
      onClick={signInWithGoogle}
      disabled={loading}
      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-60"
    >
      {label}
    </button>
  );
};

export const AuthDivider = () => {
  const t = useT();
  return (
  <div className="flex items-center gap-3 w-full my-4 text-muted text-sm">
    <div className="h-px flex-1 bg-line-stronger" />
    {t.auth.orUseEmail}
    <div className="h-px flex-1 bg-line-stronger" />
  </div>
  );
};
