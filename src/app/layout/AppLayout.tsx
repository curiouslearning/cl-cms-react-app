import Box from '@mui/material/Box'
import { Suspense, useRef, useState } from 'react'
import Drawer from '@mui/material/Drawer'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { Outlet, useLocation } from 'react-router'

import { useCurrentUser, useSession } from '@/features/auth'
import { DeliveryStatusProvider } from '@/features/publish'
import { errorMessage, SessionExpiredError } from '@/shared/api'
import { LoadState } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { DeliveryBannerSlot } from './DeliveryBannerSlot'
import { SidebarUserCard } from './SidebarUserCard'
import { NAV_DRAWER_ID, SIDEBAR_WIDTH, SideNav, SideNavContent } from './SideNav'
import { SkipLink } from './SkipLink'
import { TopBar } from './TopBar'

export function AppLayout() {
  const user = useCurrentUser()
  const { signOut } = useSession()
  const toast = useToast()
  // One sign-out at a time: a double click must not send two requests. The ref blocks at once; the state shows it.
  const inFlight = useRef(false)
  const [signingOut, setSigningOut] = useState(false)

  // Narrow screens: the sidebar is a drawer. It closes when the route changes (a chosen link, back/forward).
  const { pathname } = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const [drawerPath, setDrawerPath] = useState(pathname)
  if (pathname !== drawerPath) {
    setDrawerPath(pathname)
    setNavOpen(false)
  }
  // From md up the sidebar is permanent: a drawer left open by a narrow window must close, or MUI's modal keeps
  // `aria-hidden` on the app and its focus trap after the window widens.
  const wide = useMediaQuery(useTheme().breakpoints.up('md'))
  if (wide && navOpen) setNavOpen(false)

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
  const card = <SidebarUserCard user={user} onSignOut={() => void handleSignOut()} signingOut={signingOut} />
  return (
    <Box sx={{ display: 'flex', minHeight: '100svh', bgcolor: 'background.default' }}>
      <SkipLink />
      <SideNav footer={card} />
      <Drawer
        variant="temporary"
        open={navOpen}
        onClose={() => setNavOpen(false)}
        sx={(theme) => ({ [theme.breakpoints.up('md')]: { display: 'none' } })}
        slotProps={{
          paper: { id: NAV_DRAWER_ID, role: 'dialog', 'aria-modal': true, 'aria-label': 'Navigation menu', sx: { width: SIDEBAR_WIDTH, maxWidth: '85vw' } },
        }}
      >
        <SideNavContent footer={card} onNavigate={() => setNavOpen(false)} />
      </Drawer>
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <TopBar menuOpen={navOpen} onMenuClick={() => setNavOpen(true)} />
        <Box component="main" id="main-content" tabIndex={-1} sx={{ '&:focus, &:focus-visible': { outline: 'none' }, boxSizing: 'border-box', width: '100%', maxWidth: 1296, p: '28px', minWidth: 0 }}>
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
