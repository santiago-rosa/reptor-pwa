import { useLocation } from 'react-router-dom'
import { useAppUpdateStore } from '../stores/appUpdateStore'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { selectNotice } from '../utils/notices'
import { InstallBanner } from './InstallBanner'

/**
 * Where the app's own notices go, at the top of each shell's content (P40.1). Shows at most one,
 * by priority. A waiting update is drawn by the global `AppUpdateBar` (it also covers public
 * pages), so here it only keeps lower notices away.
 */
export function NoticeSlot() {
  const { pathname } = useLocation()
  const updateReady = useAppUpdateStore((s) => s.ready && s.apply != null)
  const install = useInstallPrompt()
  const notice = selectNotice({ pathname, updateReady, installDue: install.showBanner })
  if (notice === 'install' && install.platform) return <InstallBanner platform={install.platform} />
  return null
}
