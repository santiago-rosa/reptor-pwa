import { Fragment, type ReactNode } from 'react'
import { useT } from '../i18n/useT'
import { CANNOT_INSTALL, type InstallPlatform } from '../utils/installPlatform'

// The browser's own icons, drawn at text size next to their names (P22.1, P40.3)
const iconClass = 'mx-0.5 inline-block h-5 w-5 align-text-bottom text-blue-400'

/** iOS/Safari Share: a square with an arrow pointing up */
const ShareIcon = () => (
  <svg aria-hidden="true" data-icon="share" className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
  </svg>
)

/** Add to Home Screen: a rounded square with a plus */
const AddIcon = () => (
  <svg aria-hidden="true" data-icon="add" className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="4" y="4" width="16" height="16" rx="3" strokeWidth={2} />
    <path strokeLinecap="round" strokeWidth={2} d="M12 8v8M8 12h8" />
  </svg>
)

/** Chrome/Firefox menu: three dots, one above the other */
const MenuIcon = () => (
  <svg aria-hidden="true" data-icon="menu" className={iconClass} fill="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
)

/** Samsung Internet menu: three lines */
const LinesIcon = () => (
  <svg aria-hidden="true" data-icon="lines" className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)

/** Desktop Chrome/Edge address-bar install icon: a screen with an arrow pointing down */
const InstallIcon = () => (
  <svg aria-hidden="true" data-icon="install" className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="3" y="4" width="18" height="13" rx="2" strokeWidth={2} />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 21h8M12 7v6M9.5 10.5L12 13l2.5-2.5" />
  </svg>
)

const ICONS: Record<string, ReactNode> = {
  share: <ShareIcon />,
  add: <AddIcon />,
  menu: <MenuIcon />,
  lines: <LinesIcon />,
  install: <InstallIcon />,
}

/** **bold** for the browser's own labels, {share} / {add} / {menu} / {lines} / {install} for its icons */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\{\w+\})/).map((part, i) => {
        if (part.startsWith('**')) return <strong key={i} className="font-semibold text-fg">{part.slice(2, -2)}</strong>
        const icon = /^\{(\w+)\}$/.exec(part)?.[1]
        if (icon && ICONS[icon]) return <Fragment key={i}>{ICONS[icon]}</Fragment>
        return part
      })}
    </>
  )
}

/**
 * Manual install steps for browsers without a one-tap prompt, in the app language: large numbered
 * steps that say where to look (P40.3). Browsers that can't install get a short note instead.
 */
export function InstallInstructions({ platform }: { platform: Exclude<InstallPlatform, 'prompt'> }) {
  const t = useT()
  if (CANNOT_INSTALL.has(platform)) {
    return (
      <p data-testid="install-cannot" className="text-sm text-tertiary">
        <RichText text={t.install.cannotInstall[platform] ?? ''} />
      </p>
    )
  }
  const steps = t.install.steps[platform] ?? []
  return (
    <ol data-testid="install-instructions" className="space-y-2.5 text-sm text-tertiary">
      {steps.map((step, i) => (
        <li key={step} className="flex gap-3">
          <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
            {i + 1}
          </span>
          <span className="min-w-0 pt-0.5 leading-relaxed">
            <RichText text={step} />
          </span>
        </li>
      ))}
    </ol>
  )
}
