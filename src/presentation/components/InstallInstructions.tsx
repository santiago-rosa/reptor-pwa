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

/** Manual install steps for browsers without a one-tap prompt (P22.1). */
export function InstallInstructions({ platform }: { platform: Exclude<InstallPlatform, 'prompt'> }) {
  const steps =
    platform === 'ios-safari' ? (
      <>
        <li>
          Tap <strong>⋯</strong> next to the address bar (or <strong>Share</strong> <ShareIcon />)
        </li>
        <li>
          Scroll down and choose <strong>Add to Home Screen</strong> <AddIcon />
        </li>
        <li>
          Keep <strong>Open as Web App</strong> on, then tap <strong>Add</strong>
        </li>
      </>
    ) : platform === 'ios-chrome' ? (
      <>
        <li>
          Tap <strong>Share</strong> <ShareIcon /> in the address bar (or <strong>⋯</strong> → <strong>Share</strong>)
        </li>
        <li>
          Choose <strong>Add to Home Screen</strong> <AddIcon />
        </li>
      </>
    ) : platform === 'ios' ? (
      <>
        <li>
          Tap <strong>Share</strong> <ShareIcon /> in the browser bar
        </li>
        <li>
          Scroll down and choose <strong>Add to Home Screen</strong> <AddIcon />
        </li>
      </>
    ) : platform === 'firefox-android' ? (
      <>
        <li>
          Tap the menu <MenuIcon />
        </li>
        <li>
          Choose <strong>Install</strong> (or <strong>Add to Home screen</strong>)
        </li>
      </>
    ) : (
      <>
        <li>
          Open the <strong>File</strong> menu (or Share <ShareIcon />)
        </li>
        <li>
          Choose <strong>Add to Dock</strong>
        </li>
      </>
    )

  return (
    <ol data-testid="install-instructions" className="list-decimal space-y-1 pl-5 text-xs text-gray-300">
      {steps}
    </ol>
  )
}
