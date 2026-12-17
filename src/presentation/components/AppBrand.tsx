import { Link } from 'react-router-dom'
import logo from '../../assets/logo.svg'

/**
 * The Reptor mark and name at the top of every shell, like other apps' title bars (P34.5).
 * Tapping it goes to that mode's home. No Beta tag here (2026-12-17): it crowded the title bar;
 * the beta is still shown on the sign-in page and in the Profile footer.
 */
export function AppBrand({ to, size = 'md' }: { to: string; size?: 'md' | 'lg' }) {
  return (
    <Link to={to} className="flex shrink-0 items-center gap-2 rounded-lg">
      <img src={logo} alt="" className={size === 'lg' ? 'h-8 w-8' : 'h-7 w-7'} />
      <span className={`${size === 'lg' ? 'text-lg' : 'text-base'} font-bold tracking-tight text-fg`}>Reptor</span>
    </Link>
  )
}
