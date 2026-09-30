import { Suspense } from 'react'
import { Outlet } from 'react-router'

import { useCurrentUser, useSession } from '@/features/auth'
import { DeliveryBanner, DeliveryStatusProvider } from '@/features/publish'
import { Button } from '@/shared/ui/button'
import { LoadState } from '@/shared/ui/page'

import { SideNav } from './SideNav'

export function AppLayout() {
  const user = useCurrentUser()
  const { signOut } = useSession()
  return (
    <div className="min-h-svh">
      <header className="bg-card flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
        <p className="text-lg font-semibold">Curious Reader · Content CMS</p>
        <div className="text-muted-foreground flex items-center gap-3 text-sm">
          {user.picture ? <img src={user.picture} alt="" className="size-7 rounded-full" /> : null}
          <span>
            {user.email} · {user.role}
          </span>
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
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
