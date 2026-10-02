import { Suspense, useRef, useState } from 'react'
import { Outlet } from 'react-router'

import { useCurrentUser, useSession } from '@/features/auth'
import { DeliveryBanner, DeliveryStatusProvider } from '@/features/publish'
import { errorMessage, SessionExpiredError } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { LoadState } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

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
    <div className="min-h-svh">
      <header className="bg-card flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
        <p className="text-lg font-semibold">Curious Reader · Content CMS</p>
        <div className="text-muted-foreground flex items-center gap-3 text-sm">
          {user.picture ? <img src={user.picture} alt="" className="size-7 rounded-full" /> : null}
          <span>
            {user.email} · {user.role}
          </span>
          {/* aria-disabled, not disabled, so a keyboard user's focus stays on the button while it works. */}
          <Button variant="outline" size="sm" aria-disabled={signingOut || undefined} onClick={() => void handleSignOut()}>
            Sign out
          </Button>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 md:flex-row md:items-start md:gap-6">
        <SideNav />
        <main className="min-w-0 flex-1 py-5">
          <DeliveryStatusProvider>
            <DeliveryBanner />
            <Suspense fallback={<LoadState />}>
              <Outlet />
            </Suspense>
          </DeliveryStatusProvider>
        </main>
      </div>
    </div>
  )
}
