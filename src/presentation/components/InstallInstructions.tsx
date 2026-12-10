import { Fragment, type ReactNode } from 'react'
import { useT } from '../i18n/useT'
import type { InstallPlatform } from '../utils/installPlatform'

const ShareIcon = () => (
  <svg aria-hidden="true" className="inline h-4 w-4 -mt-0.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
  </svg>
)

const AddIcon = () => (
  <svg aria-hidden="true" className="inline h-4 w-4 -mt-0.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <rect x="4" y="4" width="16" height="16" rx="3" strokeWidth={2} />
    <path strokeLinecap="round" strokeWidth={2} d="M12 8v8M8 12h8" />
  </svg>
)

const MenuIcon = () => (
  <svg aria-hidden="true" className="inline h-4 w-4 -mt-0.5 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
)

/** One step: **bold** for the browser's own labels, {share} / {add} / {menu} for its icons (P25.2). */
function Step({ text }: { text: string }) {
  const icons: Record<string, ReactNode> = { share: <ShareIcon />, add: <AddIcon />, menu: <MenuIcon /> }
  return (
    <li>
      {text.split(/(\*\*[^*]+\*\*|\{\w+\})/).map((part, i) => {
        if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
        const icon = /^\{(\w+)\}$/.exec(part)?.[1]
        if (icon && icons[icon]) return <Fragment key={i}>{icons[icon]}</Fragment>
        return part
      })}
    </li>
  )
}

/** Manual install steps for browsers without a one-tap prompt (P22.1), in the app language. */
export function InstallInstructions({ platform }: { platform: Exclude<InstallPlatform, 'prompt'> }) {
  const t = useT()
  const steps = t.install.steps[platform] ?? []
  return (
    <ol data-testid="install-instructions" className="list-decimal space-y-1 pl-5 text-xs text-gray-300">
      {steps.map((step) => (
        <Step key={step} text={step} />
      ))}
    </ol>
  )
}
