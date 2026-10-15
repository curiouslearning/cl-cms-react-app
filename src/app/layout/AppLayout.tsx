import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Suspense, useRef, useState } from 'react'
import { Outlet } from 'react-router'

import { useCurrentUser, useSession } from '@/features/auth'
import { LanguageSelector } from '@/features/current-language'
import { DeliveryStatusProvider } from '@/features/publish'
import { errorMessage, SessionExpiredError } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { LoadState } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { DeliveryBannerSlot } from './DeliveryBannerSlot'
import { SideNav } from './SideNav'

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
    <Box sx={{ minHeight: '100svh' }}>
      <Box component="header" sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 3, py: 2 }}>
          <Typography sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Curious Reader · Content CMS</Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1.5, color: 'text.secondary', typography: 'body2' }}>
            {/* The language the Graphemes and Words sections work in (spec 007). */}
            <LanguageSelector />
            {/* Decorative: the email next to it says who it is. */}
            {user.picture ? <Box component="img" src={user.picture} alt="" sx={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }} /> : null}
            <span>
              {user.email} · {user.role}
            </span>
          {/* aria-disabled, not disabled, so a keyboard user's focus stays on the button while it works. */}
            <Button variant="outline" size="sm" aria-disabled={signingOut || undefined} onClick={() => void handleSignOut()}>
              Sign out
            </Button>
          </Stack>
        </Stack>
      </Box>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        sx={{ mx: 'auto', maxWidth: 1280, px: 2, gap: { xs: 2, md: 3 }, alignItems: { md: 'flex-start' } }}
      >
        <SideNav />
        <Box component="main" sx={{ minWidth: 0, flex: 1, py: 2.5 }}>
          <Suspense fallback={<LoadState />}>
            <DeliveryStatusProvider>
              <DeliveryBannerSlot />
              <Suspense fallback={<LoadState />}>
                <Outlet />
              </Suspense>
            </DeliveryStatusProvider>
          </Suspense>
        </Box>
      </Stack>
    </Box>
  )
}
