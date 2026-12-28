import Box from '@mui/material/Box'
import { Suspense } from 'react'
import { Outlet } from 'react-router'

import { roleLabel, useCurrentUser } from '@/features/auth'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadState } from '@/shared/ui/page'

import { ColorSchemeSelect } from './ColorSchemeSelect'
import { SkipLink } from './SkipLink'
import { useSignOut } from './useSignOut'

/**
 * What an outside reviewer sees around their page (Git Issue 61; canvas "Reviewer view"): one bar with the CMS's name,
 * who they are, Appearance and Sign out. No sidebar and no staff language picker: the API refuses them the data of both.
 */
export function ReviewerLayout() {
  const user = useCurrentUser()
  const { signingOut, signOut } = useSignOut()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100svh', bgcolor: 'background.default' }}>
      <SkipLink />
      <Box
        component="header"
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 20px', px: '28px', py: '12px', bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
      >
        <Box component="span" sx={{ flex: '1 1 200px', typography: 'h2', color: 'primary.main' }}>
          Curious Learning
        </Box>
        <Muted>
          {user.name?.trim() || user.email} · {roleLabel(user.role)}
        </Muted>
        <ColorSchemeSelect />
        {/* aria-disabled, not disabled, so a keyboard user's focus stays on the button while it works. */}
        <Button variant="outline" size="sm" aria-disabled={signingOut || undefined} onClick={signOut}>
          Sign out
        </Button>
      </Box>
      <Box component="main" id="main-content" tabIndex={-1} sx={{ '&:focus, &:focus-visible': { outline: 'none' }, boxSizing: 'border-box', width: '100%', maxWidth: 1180, mx: 'auto', p: '28px', minWidth: 0 }}>
        <Suspense fallback={<LoadState />}>
          <Outlet />
        </Suspense>
      </Box>
    </Box>
  )
}
