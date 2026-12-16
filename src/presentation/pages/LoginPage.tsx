import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { AuthBrand } from '../components/AuthBrand';
import { AuthDivider, GoogleSignInButton } from '../components/GoogleSignInButton';
import { useErrorText, useT } from '../i18n/useT';

export const LoginPage = () => {
  const t = useT();
  const errorOf = useErrorText();
  const { signIn, loading, error, user } = useAuthStore();
  const navigate = useNavigate();

  // Local state for email/password login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Google is the main path (P34.1); the email form is for accounts that already use a password
  const [showEmail, setShowEmail] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  // After OAuth redirect, sync Supabase session into our auth store
  useEffect(() => {
    const sync = async () => {
      await useAuthStore.getState().refreshSession();
      const { user } = useAuthStore.getState();
      if (user) {
        navigate('/');
        // Clear any leftover hash fragment from the OAuth callback
        window.location.hash = '';
      }
    };
    sync();
  }, [navigate]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await signIn(email, password);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface p-4 text-fg">
      <div className="bg-raised p-8 rounded shadow-md w-full max-w-sm flex flex-col items-center text-fg">
        <AuthBrand />

        {/* Google first: least friction */}
        <GoogleSignInButton label={t.auth.continueWithGoogle} />

        {showEmail ? (
          <>
            <AuthDivider />

            {/* Email / password form */}
            <form onSubmit={handleEmailLogin} className="flex flex-col gap-2 w-full mb-2">
              <input
                type="email"
                placeholder={t.auth.email}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="border border-line-stronger p-2 rounded w-full bg-strong text-fg placeholder-muted"
              />
              <input
                type="password"
                placeholder={t.auth.password}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="border border-line-stronger p-2 rounded w-full bg-strong text-fg placeholder-muted"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded"
              >
                {loading ? t.auth.signingIn : t.auth.signIn}
              </button>
            </form>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowEmail(true)}
            className="mt-4 text-sm text-muted underline"
          >
            {t.auth.signInWithEmail}
          </button>
        )}

        {/* Link to register */}
        <div className="mt-2 w-full text-center">
          <Link to="/register" className="text-blue-400 underline">
            {t.auth.createAnAccount}
          </Link>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-red-500 w-full text-center">
            {errorOf(error)}
          </p>
        )}

        <Link to="/privacy" className="mt-6 text-xs text-muted underline">
          {t.legal.linkLabel}
        </Link>
      </div>
    </div>
  );
};