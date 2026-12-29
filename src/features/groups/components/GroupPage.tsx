import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'

import { panelSx } from '@/features/manifests'
import { errorMessage, isNotFound, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'

/** The right panel: a region named by its `h2`, the group's name ("Group" while there is none), and the way back. */
function Panel({ title, chip, actions, children }: { readonly title: string; readonly chip?: ReactNode; readonly actions?: ReactNode; readonly children: ReactNode }) {
  const headingId = useId()
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ ...panelSx, p: 2.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography component="h2" variant="h2" id={headingId} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {title}
          </Typography>
          {chip}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {actions}
          <Button asChild variant="outline" size="sm">
            <Link to="/groups">All groups</Link>
          </Button>
        </Box>
      </Box>
      {children}
    </Box>
  )
}

/** Git Issue 65 (R-64): the chosen group, the right panel of the Groups page. */
export function GroupPage({ id }: { readonly id: string }) {
  const api = useApi()
  const result = useAsync(() => api.groups.get(id), [api, id])
  if (result.status === 'loading') {
    return (
      <Panel title="Group">
        <LoadState />
      </Panel>
    )
  }
  if (result.status === 'error') {
    return (
      <Panel title="Group">
        {isNotFound(result.error) ? (
          // Trying again can't help: groups are never deleted, so the address is wrong.
          <Muted>This group doesn&apos;t exist. Check the address, or choose a group from the list.</Muted>
        ) : (
          <LoadFailure message={`Couldn't load the group: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the group" />
        )}
      </Panel>
    )
  }
  const group = result.data
  return (
    <Panel title={group.name} chip={group.status === 'closed' ? <StatusChip tone="grey">Closed</StatusChip> : null}>
      <Muted>{group.code}</Muted>
    </Panel>
  )
}
