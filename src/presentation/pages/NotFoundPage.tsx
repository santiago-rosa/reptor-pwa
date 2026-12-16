import { Link } from 'react-router-dom'
import { useT } from '../i18n/useT'
import logo from '../../assets/logo.svg'

/** Unknown URLs (P34.4), signed in or out. Home sends a signed-out visitor on to sign-in. */
export function NotFoundPage() {
  const t = useT()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-center text-fg">
      <img src={logo} alt="" className="mb-4 h-16 w-16" />
      <h1 className="mb-2 text-xl font-bold">{t.notFound.title}</h1>
      <p className="mb-6 max-w-sm text-sm text-muted">{t.notFound.body}</p>
      <Link
        to="/"
        replace
        className="w-full max-w-xs rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500"
      >
        {t.notFound.goHome}
      </Link>
    </div>
  )
}
