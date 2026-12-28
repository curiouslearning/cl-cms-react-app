import Box from '@mui/material/Box'
import { Suspense, useState } from 'react'
import Drawer from '@mui/material/Drawer'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { Outlet, useLocation } from 'react-router'

import { useCurrentUser } from '@/features/auth'
import { LoadState } from '@/shared/ui/page'

import { SidebarUserCard } from './SidebarUserCard'
import { NAV_DRAWER_ID, SIDEBAR_WIDTH, SideNav, SideNavContent } from './SideNav'
import { SkipLink } from './SkipLink'
import { TopBar } from './TopBar'
import { useSignOut } from './useSignOut'

export function AppLayout() {
  const user = useCurrentUser()
  const { signingOut, signOut } = useSignOut()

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

  const card = <SidebarUserCard user={user} onSignOut={signOut} signingOut={signingOut} />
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
            <Outlet />
          </Suspense>
        </Box>
      </Box>
    </Box>
  )
}
