import { Component, type ReactNode } from 'react'
import { useLocation } from 'react-router'

import { RouteErrorPage, type RouteErrorVariant } from './RouteErrorPage'

interface BoundaryProps {
  readonly variant: RouteErrorVariant
  /** Changes on every navigation, including one to the same address ("Try again"), which clears the error. */
  readonly resetKey: string
  readonly children: ReactNode
}

interface BoundaryState {
  readonly failure: { readonly error: unknown; readonly resetKey: string } | null
}

class Boundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failure: null }

  static getDerivedStateFromError(error: unknown): Partial<BoundaryState> {
    // The key is filled in by getDerivedStateFromProps on the next render.
    return { failure: { error, resetKey: '' } }
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    if (!state.failure) return null
    if (state.failure.resetKey === '') return { failure: { error: state.failure.error, resetKey: props.resetKey } }
    return state.failure.resetKey === props.resetKey ? null : { failure: null }
  }

  override render() {
    const { failure } = this.state
    return failure ? <RouteErrorPage variant={this.props.variant} error={failure.error} /> : this.props.children
  }
}

/**
 * Catches a route that crashes or whose code can't be downloaded (FR-004 to FR-007) and shows `RouteErrorPage`.
 * Any navigation clears it. The app routes declaratively (T039): the data router's error routes would cost about
 * 16.6 kB gzip at start-up.
 */
export function RouteErrorBoundary({ variant, children }: { readonly variant: RouteErrorVariant; readonly children: ReactNode }) {
  const location = useLocation()
  return (
    <Boundary variant={variant} resetKey={location.key}>
      {children}
    </Boundary>
  )
}
