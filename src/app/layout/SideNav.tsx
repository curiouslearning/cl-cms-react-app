import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import KeyOutlined from '@mui/icons-material/KeyOutlined'
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import PublishOutlined from '@mui/icons-material/PublishOutlined'
import SortByAlphaOutlined from '@mui/icons-material/SortByAlphaOutlined'
import SportsEsportsOutlined from '@mui/icons-material/SportsEsportsOutlined'
import TranslateOutlined from '@mui/icons-material/TranslateOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Collapse from '@mui/material/Collapse'
import type { SvgIconComponent } from '@mui/icons-material'
import { useId, useState, type MouseEvent, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'

import { navGroupsFor, useCurrentUser, type NavGroup, type NavItem } from '@/features/auth'
import { useLeaveGuard } from '@/shared/ui/unsaved-changes-context'

/** The id of the navigation drawer's dialog, which the top bar's menu button controls. */
export const NAV_DRAWER_ID = 'app-nav-drawer'

/** The sidebar's width at `md` and above (the mockup's 264px). */
export const SIDEBAR_WIDTH = 264

/** One decorative icon per section, keyed by path (kept here so the navigation model stays pure TypeScript). */
const ICONS: Record<string, SvgIconComponent> = {
  '/languages': TranslateOutlined,
  '/library': SortByAlphaOutlined,
  '/apps': SportsEsportsOutlined,
  '/inventory': Inventory2Outlined,
  '/upload': UploadFileOutlined,
  '/publish': PublishOutlined,
  '/tokens': KeyOutlined,
  '/users': PeopleOutlined,
}

/** Primary on the dark sidebar is below 3:1, so the focus ring here is the sidebar accent (research R3). */
const sidebarRing = { outline: '2px solid var(--mui-palette-sidebar-accent)', outlineOffset: 2 } as const

const groupLabelSx = {
  fontSize: '0.6875rem',
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'sidebar.muted',
} as const

function NavItemLink({ item, onNavigate }: { readonly item: NavItem; readonly onNavigate: (() => void) | undefined }) {
  const Icon = ICONS[item.path]
  const guard = useLeaveGuard()
  const { pathname } = useLocation()
  // Spec 077 (US2): with unsaved edits on the page, ask before going to another address; the guard navigates itself
  // once the person discards them. A modified or non-primary click (a new tab or window) is left to the browser: the
  // page and its edits stay.
  const choose = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (guard.unsaved() && pathname !== item.path) {
      event.preventDefault()
      void guard.leave(item.path).then((left) => {
        if (left) onNavigate?.()
      })
      return
    }
    onNavigate?.()
  }
  return (
    <Box component="li" sx={{ listStyle: 'none' }}>
      <Box
        component={NavLink}
        to={item.path}
        onClick={choose}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          px: '10px',
          py: '8px',
          borderRadius: '8px',
          color: 'sidebar.text',
          textDecoration: 'none',
          fontSize: '0.875rem',
          fontWeight: 500,
          '& svg': { fontSize: 18, color: 'sidebar.muted' },
          '&:hover': { color: 'sidebar.textStrong' },
          '&:focus-visible': sidebarRing,
          // NavLink marks the current section with aria-current="page" and the "active" class.
          '&.active': { bgcolor: 'sidebar.active', color: 'sidebar.textStrong', fontWeight: 700, boxShadow: 'inset 3px 0 0 var(--mui-palette-sidebar-accent)', '& svg': { color: 'sidebar.accent' } },
        }}
      >
        {Icon ? <Icon aria-hidden="true" /> : <Box component="span" aria-hidden="true" sx={{ width: 18, flexShrink: 0 }} />}
        <span>{item.label}</span>
      </Box>
    </Box>
  )
}

function ItemList({ items, label, id, onNavigate }: { readonly items: NavItem[]; readonly label: string; readonly id?: string; readonly onNavigate: (() => void) | undefined }) {
  return (
    <Box component="ul" aria-label={label} id={id} sx={{ display: 'flex', flexDirection: 'column', gap: '2px', m: 0, p: 0 }}>
      {items.map((item) => (
        <NavItemLink key={item.path} item={item} onNavigate={onNavigate} />
      ))}
    </Box>
  )
}

/** A group that is always open: its label, then its links. */
function PlainGroup({ group, onNavigate }: { readonly group: NavGroup; readonly onNavigate: (() => void) | undefined }) {
  const labelId = useId()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <Box component="span" id={labelId} sx={{ ...groupLabelSx, px: '10px', pt: '6px', pb: '4px' }}>
        {group.label}
      </Box>
      <Box component="ul" aria-labelledby={labelId} sx={{ display: 'flex', flexDirection: 'column', gap: '2px', m: 0, p: 0 }}>
        {group.items.map((item) => (
          <NavItemLink key={item.path} item={item} onNavigate={onNavigate} />
        ))}
      </Box>
    </Box>
  )
}

/** A collapsible group ("Advanced"): a disclosure button, open when the current page is inside it. */
function DisclosureGroup({ group, onNavigate }: { readonly group: NavGroup; readonly onNavigate: (() => void) | undefined }) {
  const { pathname } = useLocation()
  const inside = group.items.some((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
  const [open, setOpen] = useState(inside)
  // Arriving on a page inside the group (a link, the address bar) opens it so the current item is not hidden.
  const [wasInside, setWasInside] = useState(inside)
  if (inside !== wasInside) {
    setWasInside(inside)
    if (inside) setOpen(true)
  }
  const panelId = useId()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', borderTop: 1, borderColor: 'sidebar.divider', pt: '12px' }}>
      <ButtonBase
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        sx={{ ...groupLabelSx, display: 'flex', alignItems: 'center', gap: '10px', px: '10px', py: '8px', borderRadius: '8px', textAlign: 'left', justifyContent: 'flex-start', '&.Mui-focusVisible, &:focus-visible': sidebarRing }}
      >
        <Box component="span" sx={{ flex: 1 }}>
          {group.label}
        </Box>
        <ExpandMoreOutlined aria-hidden="true" sx={{ fontSize: 16, transform: open ? 'rotate(180deg)' : 'none' }} />
      </ButtonBase>
      <Collapse in={open} id={panelId}>
        <ItemList items={group.items} label={group.label} onNavigate={onNavigate} />
      </Collapse>
    </Box>
  )
}

/**
 * What the sidebar holds: the brand block, the groups of links the person may see and, at the bottom, `footer` (the
 * user card). Used by the permanent sidebar and by the drawer on narrow screens. `onNavigate` runs when a link is chosen.
 */
export function SideNavContent({ footer, onNavigate }: { readonly footer?: ReactNode; readonly onNavigate?: () => void }) {
  const user = useCurrentUser()
  return (
    <Box
      sx={{
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        minHeight: '100%',
        p: '20px 14px',
        bgcolor: 'sidebar.bg',
        color: 'sidebar.text',
      }}
    >
      <Box component="nav" aria-label="Sections" sx={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', px: 1, pt: 0.5, pb: 1 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '9px', bgcolor: 'sidebar.brand', color: 'sidebar.brandGlyph', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MenuBookOutlined aria-hidden="true" sx={{ fontSize: 18 }} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'sidebar.textStrong' }}>
              Curious Learning
            </Box>
            <Box component="span" sx={{ fontSize: '0.75rem', color: 'sidebar.muted' }}>
              Content Management
            </Box>
          </Box>
        </Box>
        {navGroupsFor(user.role).map((group) =>
          group.collapsible ? (
            <DisclosureGroup key={group.id} group={group} onNavigate={onNavigate} />
          ) : (
            <PlainGroup key={group.id} group={group} onNavigate={onNavigate} />
          ),
        )}
      </Box>
      {footer ? (
        <Box component="section" aria-label="Account" sx={{ mt: 'auto' }}>
          {footer}
        </Box>
      ) : null}
    </Box>
  )
}

/** The permanent sidebar (from `md` up): sticky, full height, scrolling on its own when the window is short. */
export function SideNav({ footer }: { readonly footer?: ReactNode }) {
  return (
    <Box
      sx={(theme) => ({
        width: SIDEBAR_WIDTH,
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        height: '100svh',
        overflowY: 'auto',
        bgcolor: 'sidebar.bg',
        // Desktop first (research R6): jsdom has no media queries, so the sidebar is shown unless a max-width query hides it.
        [theme.breakpoints.down('md')]: { display: 'none' },
      })}
    >
      <SideNavContent footer={footer} />
    </Box>
  )
}
