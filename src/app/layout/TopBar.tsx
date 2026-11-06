import MenuOutlined from '@mui/icons-material/MenuOutlined'
import Box from '@mui/material/Box'
import Breadcrumbs from '@mui/material/Breadcrumbs'
import IconButton from '@mui/material/IconButton'

import { LanguageSelector } from '@/features/current-language'
import { useLocation } from 'react-router'

import { breadcrumbFor } from './breadcrumbs'
import { NAV_DRAWER_ID } from './SideNav'

/**
 * The page banner (spec 015): the breadcrumb for the current route and the language picker, on a white bar. No global
 * search, and below `md` the button that opens the navigation drawer. Group crumbs are plain text (a group has no page); the last crumb is the current page.
 */
export function TopBar({ onMenuClick, menuOpen }: { readonly onMenuClick: () => void; readonly menuOpen: boolean }) {
  const { pathname } = useLocation()
  const crumbs = breadcrumbFor(pathname)
  const hasOwnPicker = pathname === '/library' || pathname.startsWith('/library/')
  return (
    <Box
      component="header"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '12px 20px',
        px: '28px',
        py: '12px',
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      {/* Below `md` the sidebar is a drawer; this opens it. Hidden from `md` up with a min-width query (research R6). */}
      <IconButton
        aria-label="Open navigation"
        aria-expanded={menuOpen}
        aria-controls={NAV_DRAWER_ID}
        onClick={onMenuClick}
        sx={(theme) => ({ [theme.breakpoints.up('md')]: { display: 'none' }, mr: -1 })}
      >
        <MenuOutlined aria-hidden="true" />
      </IconButton>
      <Breadcrumbs aria-label="Breadcrumb" sx={{ flex: '1 1 200px', fontSize: '0.8125rem', color: 'text.secondary' }}>
        {crumbs.map((crumb, index) => (
          <Box
            key={`${String(index)}-${crumb}`}
            component="span"
            {...(index === crumbs.length - 1 ? { 'aria-current': 'page' as const } : {})}
            sx={{ fontSize: '0.8125rem', color: index === crumbs.length - 1 ? 'text.primary' : 'text.secondary', fontWeight: index === crumbs.length - 1 ? 600 : 400 }}
          >
            {crumb}
          </Box>
        ))}
      </Breadcrumbs>
      {/* The library's page header carries its own picker (spec 016), so the bar leaves it out there. */}
      {hasOwnPicker ? null : <LanguageSelector />}
    </Box>
  )
}
