import Box from '@mui/material/Box'
import { useId, useState } from 'react'
import { NavLink } from 'react-router'

import type { Group } from '@/shared/api'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Field, Muted } from '@/shared/ui/layout'
import { StatusChip } from '@/shared/ui/status-chip'

import { matchingGroups, ownContentText } from '../model/groupWords'

/** Git Issue 65 (US1): the list panel: a search, then each group as a link, open ones first (the API's order). */
export function GroupList({ groups }: { readonly groups: readonly Group[] }) {
  const searchId = useId()
  const [text, setText] = useState('')
  const found = matchingGroups(groups, text)
  return (
    <Box sx={{ display: 'grid', gap: 1.25 }}>
      <Field>
        <Label htmlFor={searchId}>Search groups by name or code</Label>
        <Input id={searchId} type="search" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Box role="status">{found.length === 0 ? <Muted>{`No group matches "${text.trim()}".`}</Muted> : null}</Box>
      <Box component="nav" aria-label="Groups list">
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
          {found.map((g) => (
            <Box component="li" key={g.id}>
              <Box
                component={NavLink}
                to={`/groups/${encodeURIComponent(g.id)}`}
                sx={{
                  display: 'grid',
                  gap: 0.25,
                  p: 1.25,
                  borderRadius: 1,
                  color: 'text.primary',
                  textDecoration: 'none',
                  typography: 'body1',
                  '&:hover': { color: 'primary.main' },
                  '&.active': { bgcolor: 'selectedRow', color: 'primary.main', boxShadow: 'inset 3px 0 0 var(--mui-palette-primary-main)' },
                }}
              >
                <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
                  <Box component="span" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
                    {g.name}
                  </Box>
                  {g.status === 'closed' ? <StatusChip tone="grey">Closed</StatusChip> : null}
                </Box>
                <Box component="span" sx={{ typography: 'caption', color: 'text.secondary', overflowWrap: 'anywhere' }}>
                  {`${g.code} · ${ownContentText(g.manifests.length)}`}
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  )
}
