import { useT } from '../i18n/useT'

/** "Beta" next to the app name (P34.3): sets expectations while Reptor is a free beta. */
export const BetaTag = () => {
  const t = useT()
  return (
    <span className="rounded-full bg-amber-500/15 px-1.5 py-1 align-middle text-[10px] leading-none font-semibold uppercase tracking-wide text-warning">
      {t.support.beta}
    </span>
  )
}
