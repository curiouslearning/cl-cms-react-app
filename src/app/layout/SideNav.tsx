import { NavLink } from 'react-router'

import { navItemsFor, useCurrentUser } from '@/features/auth'
import { cn } from '@/shared/lib/utils'

export function SideNav() {
  const user = useCurrentUser()
  return (
    <nav aria-label="Sections" className="flex flex-row flex-wrap gap-1.5 md:sticky md:top-0 md:w-52 md:shrink-0 md:flex-col md:py-5">
      {navItemsFor(user.role).map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) =>
            cn(
              'rounded-md border border-transparent px-3 py-2 text-sm transition-colors',
              'hover:bg-accent focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]',
              isActive && 'border-primary/40 bg-accent font-semibold',
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
