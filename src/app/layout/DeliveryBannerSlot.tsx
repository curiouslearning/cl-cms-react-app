import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Component, Suspense, type ReactNode } from 'react'

import { DeliveryBanner } from '@/features/publish'
import { Button } from '@/shared/ui/button'

import { reloadPage } from '../pages/reload'

/** The banner's frame while its code loads or after it failed to: same place and name as the banner itself. */
function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <Box
      component="section"
      aria-label="Delivery status"
      sx={{ mb: 2, px: 1.5, py: 1, border: 1, borderColor: 'divider', borderRadius: '8px', bgcolor: 'background.paper', display: 'flex', alignItems: 'center', gap: 1.5 }}
    >
      {children}
    </Box>
  )
}

class BannerBoundary extends Component<{ readonly children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <Frame>
        <Typography role="alert" variant="caption" color="error">
          Delivery status couldn&apos;t be loaded: its code couldn&apos;t be downloaded.
        </Typography>
        <Button variant="link" size="sm" onClick={() => reloadPage()}>
          Reload page
        </Button>
      </Frame>
    )
  }
}

/**
 * The lazily loaded delivery banner (T042): the same loading line as the banner while its code downloads, and if
 * that fails, a message with a reload in the banner's place, so the section and navigation stay usable.
 */
export function DeliveryBannerSlot() {
  return (
    <BannerBoundary>
      <Suspense
        fallback={
          <Frame>
            <Typography role="status" variant="caption" color="textSecondary">
              Loading delivery status…
            </Typography>
          </Frame>
        }
      >
        <DeliveryBanner />
      </Suspense>
    </BannerBoundary>
  )
}
