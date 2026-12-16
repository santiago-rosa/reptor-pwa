import { useAuthStore } from '../stores/authStore';
import { useT } from '../i18n/useT';

/** Primary auth action: Google is the low-friction path, so it sits above the email form. */
export const GoogleSignInButton = ({ label }: { label: string }) => {
  const { signInWithGoogle, loading } = useAuthStore();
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
