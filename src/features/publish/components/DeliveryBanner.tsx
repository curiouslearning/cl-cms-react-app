import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

import { bannerMeta, deliveryError, OVERALL_LABEL, overallState, publicState, type OverallState } from '../model/deliveryModel'
import { useDelivery } from './delivery-context'
import { useDeliveryActions } from './useDeliveryActions'

const TONE: Record<OverallState, string> = {
  current: 'border-l-success',
  queued: 'border-l-warning',
  rebuilding: 'border-l-primary',
  failed: 'border-l-destructive bg-destructive/5',
}

/** Delivery status on every section (US6 scenarios 1–3). */
export function DeliveryBanner() {
  const { state, refresh } = useDelivery()
  const user = useCurrentUser()
  const actions = useDeliveryActions()

  const frame = (tone: string, body: ReactNode, extra?: ReactNode) => (
    <section
      aria-label="Delivery status"
      className={cn('bg-card mb-4 flex items-start justify-between gap-3 rounded-lg border border-l-4 px-3 py-2 text-xs', tone)}
    >
      <div role="status" aria-live="polite" className="min-w-0">
        {body}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {extra}
        <Link to="/publish" className="text-primary underline underline-offset-2">
          Publish detail
        </Link>
      </div>
    </section>
  )

  switch (state.status) {
    case 'loading':
      return frame('border-l-muted-foreground', <span className="text-muted-foreground">Loading delivery status…</span>)
    case 'error':
      return frame(
        'border-l-destructive',
        <>
          <strong className="mr-2">Delivery status unavailable</strong>
          <span className="text-destructive">{state.message}</span>
        </>,
        <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={refresh}>
          Retry
        </Button>,
      )
    case 'ready': {
      const overall = overallState(state.data)
      const error = deliveryError(state.data)
      const retry =
        overall === 'failed' && canEdit(user.role) ? (
          <Button
            variant="destructive"
            size="sm"
            className="h-7"
            onClick={() => void (publicState(state.data.publish) === 'failed' ? actions.publish() : actions.rebuild())}
          >
            Retry
          </Button>
        ) : null
      return frame(
        TONE[overall],
        <>
          <strong className="mr-2">{OVERALL_LABEL[overall]}</strong>
          <span className="text-muted-foreground break-words">{bannerMeta(state.data)}</span>
          {error ? <p className="text-destructive mt-1 break-words">{error}</p> : null}
        </>,
        retry,
      )
    }
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}
