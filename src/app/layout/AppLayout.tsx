import Box from '@mui/material/Box'
import { Suspense, useRef, useState } from 'react'
import { Outlet } from 'react-router'

import { useCurrentUser, useSession } from '@/features/auth'
import { DeliveryStatusProvider } from '@/features/publish'
import { errorMessage, SessionExpiredError } from '@/shared/api'
import { LoadState } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { DeliveryBannerSlot } from './DeliveryBannerSlot'
import { SidebarUserCard } from './SidebarUserCard'
import { SideNav } from './SideNav'
import { TopBar } from './TopBar'

export function AppLayout() {
  const user = useCurrentUser()
  const { signOut } = useSession()
  const toast = useToast()
  // One sign-out at a time: a double click must not send two requests. The ref blocks at once; the state shows it.
  const inFlight = useRef(false)
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    if (inFlight.current) return
    inFlight.current = true
    setSigningOut(true)
    try {
      await signOut()
    } catch (error) {
      // An ended session already returns the person to sign-in with its own notice (FR-008).
      if (!(error instanceof SessionExpiredError)) toast.show(`Couldn't sign out: ${errorMessage(error)}`, 'error')
    } finally {
      inFlight.current = false
      setSigningOut(false)
    }
  }
  return (
    <Box sx={{ display: 'flex', minHeight: '100svh', bgcolor: 'background.default' }}>
      <SideNav footer={<SidebarUserCard user={user} onSignOut={() => void handleSignOut()} signingOut={signingOut} />} />
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <TopBar />
        <Box component="main" id="main-content" sx={{ boxSizing: 'border-box', width: '100%', maxWidth: 1296, p: '28px', minWidth: 0 }}>
          <Suspense fallback={<LoadState />}>
            <DeliveryStatusProvider>
              <DeliveryBannerSlot />
              <Suspense fallback={<LoadState />}>
                <Outlet />
              </Suspense>
            </DeliveryStatusProvider>
          </Suspense>
        </Box>
      </Box>
    </Box>
  )
}
