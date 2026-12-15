import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'

import { roleLabel } from '@/features/auth'
import type { SessionUser } from '@/shared/api'

/** Up to two initials: the first letters of the first two words of the name, or the first letter of the email. */
function initialsOf(user: SessionUser): string {
  const source = user.name?.trim() || user.email
  const words = source.split(/[\s@._-]+/).filter(Boolean)
  const letters = user.name?.trim() ? words.slice(0, 2).map((word) => Array.from(word)[0] ?? '') : [Array.from(words[0] ?? '')[0] ?? '']
  return letters.join('').toUpperCase()
}

interface SidebarUserCardProps {
  readonly user: SessionUser
  readonly onSignOut: () => void
  /** A sign-out is in flight: the button stays focusable but inert (`aria-disabled`). */
  readonly signingOut: boolean
}

/** The signed-in person at the bottom of the sidebar: picture or initials, name or email, role, and Sign out. */
export function SidebarUserCard({ user, onSignOut, signingOut }: SidebarUserCardProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: '10px', borderRadius: '10px', bgcolor: 'sidebar.card' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
        {user.picture ? (
          // Decorative: the name next to it says who it is.
          <Box component="img" src={user.picture} alt="" referrerPolicy="no-referrer" sx={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
        ) : (
          <Box
            aria-hidden="true"
            sx={{ width: 30, height: 30, flexShrink: 0, borderRadius: '50%', bgcolor: 'sidebar.avatar', color: 'sidebar.textStrong', fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {initialsOf(user)}
          </Box>
        )}
        <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Box
            component="span"
            title={user.name?.trim() || user.email}
            sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'sidebar.textStrong', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {user.name?.trim() || user.email}
          </Box>
          <Box component="span" sx={{ fontSize: '0.75rem', color: 'sidebar.muted' }}>
            {roleLabel(user.role)}
          </Box>
        </Box>
      </Box>
      {/* aria-disabled, not disabled, so a keyboard user's focus stays on the button while it works. */}
      <ButtonBase
        aria-disabled={signingOut || undefined}
        onClick={onSignOut}
        sx={{
          alignSelf: 'stretch',
          justifyContent: 'center',
          py: '6px',
          borderRadius: '8px',
          border: 1,
          borderColor: 'sidebar.divider',
          color: 'sidebar.text',
          fontSize: '0.8125rem',
          fontWeight: 600,
          '&:hover': { color: 'sidebar.textStrong' },
          '&.Mui-focusVisible, &:focus-visible': { outline: '2px solid var(--mui-palette-sidebar-accent)', outlineOffset: 2 },
        }}
      >
        Sign out
      </ButtonBase>
    </Box>
  )
}
