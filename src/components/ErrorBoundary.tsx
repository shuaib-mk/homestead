import { TriangleAlert } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { logError } from '../lib/errorLog'

interface State { failed: boolean }

/** Catches render errors, records them in the local error log and shows a themed fallback. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State { return { failed: true } }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logError('render', Object.assign(new Error(error.message), { stack: `${error.stack ?? ''}\n${info.componentStack ?? ''}` }))
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section className="mx-auto max-w-2xl px-4 py-16 text-center" role="alert">
        <div className="card p-6 sm:p-8">
          <TriangleAlert aria-hidden size={44} className="mx-auto mb-3" />
          <h1 className="my-3 text-2xl uppercase sm:text-3xl">This page fell over</h1>
          <p className="mb-6">Something broke while drawing this page. Your saved homestead is untouched. The error was noted on this device only.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="/" className="btn btn-brick">Back to the front door</a>
            <a href="/errors" className="btn btn-paper">See error log</a>
          </div>
        </div>
      </section>
    )
  }
}
