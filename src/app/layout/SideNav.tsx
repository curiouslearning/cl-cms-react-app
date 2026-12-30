import AssignmentTurnedInOutlined from '@mui/icons-material/AssignmentTurnedInOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import KeyOutlined from '@mui/icons-material/KeyOutlined'
import ListAltOutlined from '@mui/icons-material/ListAltOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import PublishOutlined from '@mui/icons-material/PublishOutlined'
import SortByAlphaOutlined from '@mui/icons-material/SortByAlphaOutlined'
import SportsEsportsOutlined from '@mui/icons-material/SportsEsportsOutlined'
import TextFieldsOutlined from '@mui/icons-material/TextFieldsOutlined'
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

import { HEADING } from '../theme'

/** The id of the navigation drawer's dialog, which the top bar's menu button controls. */
export const NAV_DRAWER_ID = 'app-nav-drawer'

/** The sidebar's width at `md` and above (the mockup's 264px). */
export const SIDEBAR_WIDTH = 264

/** One decorative icon per section, keyed by path (kept here so the navigation model stays pure TypeScript). */
const ICONS: Record<string, SvgIconComponent> = {
  '/': HomeOutlined,
  '/languages': TranslateOutlined,
  '/library': SortByAlphaOutlined,
  '/ui-text': TextFieldsOutlined,
  '/review-assignments': AssignmentTurnedInOutlined,
  '/activity-library': ExtensionOutlined,
  '/apps': SportsEsportsOutlined,
  '/inventory': Inventory2Outlined,
  '/upload': UploadFileOutlined,
  '/manifests': ListAltOutlined,
  '/groups': GroupsOutlined,
  '/publish': PublishOutlined,
  '/tokens': KeyOutlined,
  '/users': PeopleOutlined,
  '/audit-log': HistoryOutlined,
}

/** The canvas's group labels (spec 112): the heading face, bold capitals, in the secondary text colour. */
const groupLabelSx = {
  fontFamily: HEADING,
  fontSize: '0.6875rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: 'text.secondary',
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
        // Home (`/`) is current only at the root address, never on the pages under it.
        end={item.path === '/'}
        onClick={choose}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          px: '10px',
          py: '8px',
          borderRadius: '8px',
          color: 'text.primary',
          textDecoration: 'none',
          fontSize: '0.875rem',
          fontWeight: 500,
          '& svg': { fontSize: 18, color: 'text.secondary' },
          '&:hover': { color: 'primary.main' },
          // NavLink marks the current section with aria-current="page" and the "active" class. Colour is not the only
          // cue: the bar and the bold text say it too (spec 112, the canvas's menu).
          '&.active': {
            bgcolor: 'selectedRow',
            color: 'primary.main',
            fontWeight: 700,
            boxShadow: 'inset 3px 0 0 var(--mui-palette-primary-main)',
            '& svg': { color: 'primary.main' },
          },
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', borderTop: 1, borderColor: 'divider', pt: '12px' }}>
      <ButtonBase
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        sx={{ ...groupLabelSx, display: 'flex', alignItems: 'center', gap: '10px', px: '10px', py: '8px', borderRadius: '8px', textAlign: 'left', justifyContent: 'flex-start' }}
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
        p: '24px 14px',
        bgcolor: 'background.paper',
        color: 'text.primary',
      }}
    >
      <Box component="nav" aria-label="Sections" sx={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* The brand block (spec 112): the canvas shows the CL logo here; until its file is in the repository, the name
            stands in for it as text, in the heading face and the logo's magenta, with the canvas's eyebrow under it. */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '4px', px: '10px', pb: 1 }}>
          <Box component="span" sx={{ fontFamily: HEADING, fontSize: '1.25rem', lineHeight: 1.2, fontWeight: 700, color: 'primary.main' }}>
            Curious Learning
          </Box>
          <Box component="span" sx={{ ...groupLabelSx, fontSize: '0.75rem' }}>
            Content Management
          </Box>
        </Box>
        {navGroupsFor(user.role).map((group) =>
          group.labelled === false ? (
            <ItemList key={group.id} items={group.items} label={group.label} onNavigate={onNavigate} />
          ) : group.collapsible ? (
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
        bgcolor: 'background.paper',
        borderRight: 1,
        borderColor: 'divider',
        // Desktop first (research R6): jsdom has no media queries, so the sidebar is shown unless a max-width query hides it.
        [theme.breakpoints.down('md')]: { display: 'none' },
      })}
    >
      <SideNavContent footer={footer} />
    </Box>
  )
}
