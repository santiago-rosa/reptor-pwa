import { Link, NavLink, Outlet } from 'react-router-dom'
import { useT } from '../i18n/useT'
import { AppBrand } from '../components/AppBrand'
import { NoticeSlot } from '../components/NoticeSlot'

/** Desktop-first shell for admin mode (P33.1): a top bar and a wide workspace. */
export function AdminLayout() {
  const t = useT()
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-2">
            <AppBrand to="/admin" />
            <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warning">
              {t.admin.badge}
            </span>
          </div>
          <nav className="flex items-center gap-1">
            {/* Coaches live on the overview; gyms have their own page (P36.1); the org chart shows every link (P39.2) */}
            <NavLink
              to="/admin/org-chart"
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-raised text-fg' : 'text-muted hover:bg-raised hover:text-fg'}`
              }
            >
              {t.orgChart.nav}
            </NavLink>
            <NavLink
              to="/admin/gyms"
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-raised text-fg' : 'text-muted hover:bg-raised hover:text-fg'}`
              }
            >
              {t.adminGyms.nav}
            </NavLink>
            <Link to="/routines" className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-raised hover:text-fg">
              {t.admin.backToApp}
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
        <NoticeSlot shell="admin" />
        <Outlet />
      </main>
    </div>
  )
}
