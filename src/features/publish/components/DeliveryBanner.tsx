import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

import { canEdit, useCurrentUser } from '@/features/auth'
import { Button } from '@/shared/ui/button'
import { RouterLink } from '@/shared/ui/link'
import type { StatusTone } from '@/shared/ui/status-tones'

import { bannerMeta, deliveryError, OVERALL_LABEL, overallState, publicState, type OverallState } from '../model/deliveryModel'
import { useDelivery } from './delivery-context'
import { useDeliveryActions } from './useDeliveryActions'

type Tone = OverallState | 'loading' | 'unavailable'

/** The banner's tint and edge: the design's status tones (spec 015); the state is also always written out. */
const TONE: Record<Tone, StatusTone> = {
  current: 'green',
  queued: 'amber',
  rebuilding: 'blue',
  failed: 'red',
  loading: 'grey',
  unavailable: 'red',
}

function Label({ children, tone }: { readonly children: ReactNode; readonly tone: StatusTone }) {
  return (
    <Box component="strong" sx={{ mr: 1, color: `status.${tone}.fg` }}>
      {children}
    </Box>
  )
}

/** Delivery status on every section (US6 scenarios 1–3). */
export function DeliveryBanner() {
  const { state, refresh } = useDelivery()
  const user = useCurrentUser()
  const actions = useDeliveryActions()

  const frame = (tone: Tone, body: ReactNode, extra?: ReactNode) => (
    <Paper
      component="section"
      aria-label="Delivery status"
      variant="outlined"
      sx={{
        mb: 2,
        px: 1.5,
        py: 1,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 1.5,
        typography: 'caption',
        borderRadius: '8px',
        bgcolor: `status.${TONE[tone]}.bg`,
        borderLeftWidth: 4,
        borderLeftColor: `status.${TONE[tone]}.fg`,
      }}
    >
      <Box role="status" aria-live="polite" sx={{ minWidth: 0 }}>
        {body}
      </Box>
      <Stack direction="row" sx={{ flexShrink: 0, alignItems: 'center', gap: 1 }}>
        {extra}
        <RouterLink to="/publish" variant="caption">
          Publish detail
        </RouterLink>
      </Stack>
    </Paper>
  )

  switch (state.status) {
    case 'loading':
      return frame(
        'loading',
        <Typography component="span" variant="caption" color="textSecondary">
          Loading delivery status…
        </Typography>,
      )
    case 'error':
      return frame(
        'unavailable',
        <>
          <Label tone="red">Delivery status unavailable</Label>
          <Typography component="span" variant="caption" color="error">
            {state.message}
          </Typography>
        </>,
        <Button variant="link" size="sm" onClick={refresh}>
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
            onClick={() => void (publicState(state.data.publish) === 'failed' ? actions.publish() : actions.rebuild())}
          >
            Retry
          </Button>
        ) : null
      return frame(
        overall,
        <>
          <Label tone={TONE[overall]}>{OVERALL_LABEL[overall]}</Label>
          <Typography component="span" variant="caption" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>
            {bannerMeta(state.data)}
          </Typography>
          {error ? (
            <Typography component="p" variant="caption" color="error" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
              {error}
            </Typography>
          ) : null}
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
