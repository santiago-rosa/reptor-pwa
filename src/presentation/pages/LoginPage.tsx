import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import logo from '../../assets/logo.svg';
import { AuthDivider, GoogleSignInButton } from '../components/GoogleSignInButton';

export const LoginPage = () => {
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
        <GoogleSignInButton label="Continue with Google" />

        <AuthDivider />

        {/* Email / password form */}
        <form onSubmit={handleEmailLogin} className="flex flex-col gap-2 w-full mb-2">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="border border-gray-600 p-2 rounded w-full bg-gray-700 text-white placeholder-gray-400"
          />
          <input
            type="password"
            placeholder="Password"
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
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* Link to register */}
        <div className="mt-2 w-full text-center">
          <Link to="/register" className="text-blue-400 underline">
            Create an account
          </Link>
        </div>

        {error && (
          <pre className="mt-2 text-red-500 whitespace-pre-wrap break-all w-full">
            {JSON.stringify(error, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
};