import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import { NavLink } from 'react-router'

import { navItemsFor, useCurrentUser } from '@/features/auth'

export function SideNav() {
  const user = useCurrentUser()
  return (
    <Stack
      component="nav"
      aria-label="Sections"
      direction={{ xs: 'row', md: 'column' }}
      sx={{ flexWrap: 'wrap', gap: 0.75, py: { md: 2.5 }, width: { md: 208 }, flexShrink: 0, position: { md: 'sticky' }, top: 0 }}
    >
      {navItemsFor(user.role).map((item) => (
        <Button
          key={item.path}
          component={NavLink}
          to={item.path}
          color="inherit"
          sx={{
            justifyContent: 'flex-start',
            px: 1.5,
            border: 1,
            borderColor: 'transparent',
            // NavLink marks the current section with aria-current="page" and the "active" class.
            '&.active': { borderColor: 'divider', bgcolor: 'action.selected', fontWeight: 600 },
          }}
        >
          {item.label}
        </Button>
      ))}
    </Stack>
  )
}
