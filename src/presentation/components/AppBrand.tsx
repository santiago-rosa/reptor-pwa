import { Link } from 'react-router-dom'
import logo from '../../assets/logo.svg'
import { BetaTag } from './BetaTag'

/**
 * The Reptor mark and name at the top of every shell, like other apps' title bars (P34.5).
 * Tapping it goes to that mode's home.
 */
export function AppBrand({ to, size = 'md', beta = true }: { to: string; size?: 'md' | 'lg'; beta?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2 rounded-lg">
      <img src={logo} alt="" className={size === 'lg' ? 'h-8 w-8' : 'h-7 w-7'} />
      <span className={`${size === 'lg' ? 'text-lg' : 'text-base'} font-bold tracking-tight text-fg`}>Reptor</span>
      {beta && <BetaTag />}
    </Link>
  )
}
