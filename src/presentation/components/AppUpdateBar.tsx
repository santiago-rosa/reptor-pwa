import { useAppUpdateStore } from '../stores/appUpdateStore'
import { useApplyUpdateOnNavigation } from '../hooks/useApplyUpdateOnNavigation'
import { useT } from '../i18n/useT'

/** "A new version of Reptor is ready · Update", while one is waiting */
export function AppUpdateBar() {
  const t = useT()
  const ready = useAppUpdateStore((s) => s.ready)
  const apply = useAppUpdateStore((s) => s.apply)
  useApplyUpdateOnNavigation()
  if (!ready || !apply) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-blue-500/40 bg-surface px-4 py-2 text-sm text-fg shadow-lg">
        <span>{t.update.ready}</span>
        <button type="button" onClick={apply} className="rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-500">
          {t.update.apply}
        </button>
      </div>
    </div>
  )
}
