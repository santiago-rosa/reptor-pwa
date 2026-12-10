import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import logo from '../../assets/logo.svg';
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-900 p-4 text-white">
      <div className="bg-gray-800 p-8 rounded shadow-md w-full max-w-sm flex flex-col items-center text-white">
        {/* App logo */}
        <img src={logo} alt="Reptor" className="w-24 h-24 mb-6" />

        {/* Google first: least friction */}
        <GoogleSignInButton label={t.auth.continueWithGoogle} />

        <AuthDivider />

        {/* Email / password form */}
        <form onSubmit={handleEmailLogin} className="flex flex-col gap-2 w-full mb-2">
          <input
            type="email"
            placeholder={t.auth.email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="border border-gray-600 p-2 rounded w-full bg-gray-700 text-white placeholder-gray-400"
          />
          <input
            type="password"
            placeholder={t.auth.password}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="border border-gray-600 p-2 rounded w-full bg-gray-700 text-white placeholder-gray-400"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded"
          >
            {loading ? t.auth.signingIn : t.auth.signIn}
          </button>
        </form>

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
      </div>
    </div>
  );
};