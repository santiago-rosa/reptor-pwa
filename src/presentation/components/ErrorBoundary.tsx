import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useT } from '../i18n/useT'
import { supportWhatsAppUrl } from '../utils/support'
import { APP_VERSION } from '../utils/appVersion'
import { isStaleChunkError, reloadOnceForStaleChunk } from '../utils/staleChunk'
import logo from '../../assets/logo.svg'

/** The crash screen (P34.4): what a render error shows instead of a blank page. */
export function CrashScreen({ error }: { error: Error | null }) {
  const t = useT()
  const detail = `${error?.name ?? 'Error'}: ${error?.message ?? ''} · ${window.location.pathname} · ${APP_VERSION}`.slice(0, 300)
  const report = supportWhatsAppUrl(t.crash.prefill(detail))
  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-center text-fg">
      <img src={logo} alt="" className="mb-4 h-16 w-16" />
      <h1 className="mb-2 text-xl font-bold">{t.crash.title}</h1>
      <p className="mb-6 max-w-sm text-sm text-muted">{t.crash.body}</p>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500"
        >
          {t.crash.reload}
        </button>
        <button
          type="button"
          onClick={() => window.location.assign('/')}
          className="w-full rounded-xl border border-line px-4 py-3 text-sm font-semibold text-fg hover:bg-raised"
        >
          {t.crash.goHome}
        </button>
        {report && (
          <a href={report} target="_blank" rel="noopener noreferrer" className="mt-2 text-sm text-muted underline">
            {t.crash.report}
          </a>
        )}
      </div>
      <p data-testid="app-version" className="mt-6 text-xs text-subtle tabular-nums">{t.support.version(APP_VERSION)}</p>
    </div>
  )
}

interface Props {
  children: ReactNode
  /** Changing it (the current path) clears a crash, so navigating away recovers without a reload */
  resetKey?: string
}

interface State {
  error: Error | null
}

/**
 * Catches render errors anywhere below it (P34.4). React still needs a class for this. Errors go to
 * the console for now; an error tracker can hook in at `componentDidCatch` later.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // A page still on the old version asked for a code file the new deploy removed: reload once
    if (isStaleChunkError(error) && reloadOnceForStaleChunk()) return
    console.error('Reptor crashed', error, info.componentStack) // i18n-ignore
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  render() {
    return this.state.error ? <CrashScreen error={this.state.error} /> : this.props.children
  }
}
