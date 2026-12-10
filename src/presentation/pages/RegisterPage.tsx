import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import logo from '../../assets/logo.svg';
import { AuthDivider, GoogleSignInButton } from '../components/GoogleSignInButton';
import { useErrorText, useT } from '../i18n/useT';

const MIN_PASSWORD_LENGTH = 6; // Supabase's default minimum

export const RegisterPage = () => {
  const t = useT();
  const errorOf = useErrorText();
  const { signUp, loading, error, user } = useAuthStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  // Clear any error left over from the login page
  useEffect(() => {
    useAuthStore.setState({ error: null });
  }, []);

  // Signed up with an immediate session (or already signed in): go to the app
  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      setFormError(t.auth.passwordTooShort(MIN_PASSWORD_LENGTH));
      return;
    }
    if (password !== confirm) {
      setFormError(t.auth.passwordsDontMatch);
      return;
    }
    const result = await signUp(email.trim(), password);
    if (result.ok && result.needsConfirmation) {
      setConfirmationSentTo(email.trim());
    }
  };

  const shownError = formError ?? error;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-900 p-4 text-white">
      <div className="bg-gray-800 p-8 rounded shadow-md w-full max-w-sm flex flex-col items-center text-white">
        <img src={logo} alt="Reptor" className="w-24 h-24 mb-6" />

        {confirmationSentTo ? (
          <div className="w-full text-center">
            <h1 className="text-lg font-bold mb-2">{t.auth.checkEmail}</h1>
            <p className="text-gray-300 mb-4">
              {t.auth.confirmationSentBefore}
              <span className="font-semibold">{confirmationSentTo}</span>
              {t.auth.confirmationSentAfter}
            </p>
            <Link to="/login" className="text-blue-400 underline">
              {t.auth.backToSignIn}
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-lg font-bold mb-4">{t.auth.createYourAccount}</h1>
            <GoogleSignInButton label={t.auth.signUpWithGoogle} />
            <AuthDivider />
            <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full mb-4">
              <input
                type="email"
                placeholder={t.auth.email}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="border border-gray-600 p-2 rounded w-full bg-gray-700 text-white placeholder-gray-400"
              />
              <input
                type="password"
                placeholder={t.auth.password}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="border border-gray-600 p-2 rounded w-full bg-gray-700 text-white placeholder-gray-400"
              />
              <input
                type="password"
                placeholder={t.auth.confirmPassword}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                className="border border-gray-600 p-2 rounded w-full bg-gray-700 text-white placeholder-gray-400"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded disabled:opacity-60"
              >
                {loading ? t.auth.creatingAccount : t.auth.createAccount}
              </button>
            </form>

            <div className="w-full text-center">
              <span className="text-gray-400">{t.auth.alreadyHaveAccount}</span>
              <Link to="/login" className="text-blue-400 underline">
                {t.auth.signIn}
              </Link>
            </div>

            {shownError && (
              <p role="alert" className="mt-3 text-red-500 w-full text-center">
                {formError ?? errorOf(error)}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
