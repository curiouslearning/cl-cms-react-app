import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useCallback, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Notice } from '@/shared/ui/notice'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { panelSx } from '@/shared/ui/panel'
import { useToast } from '@/shared/ui/toast-context'

import { GroupList } from './GroupList'
import { GroupPage } from './GroupPage'
import { NewGroupDialog } from './GroupDialogs'

/**
 * Git Issue 65 (R-64): the Groups page, two panels as the Manifests page: the list, and the group of `/groups/:id`.
 * Below `lg` one panel shows at a time. The notice stays in every state until groups are published (slice 2).
 */
export function GroupsPage() {
  const api = useApi()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const toast = useToast()
  const id = useMatch('/groups/:id')?.params.id ?? null
  const result = useAsync(() => api.groups.list(), [api])
  const [creating, setCreating] = useState(false)
  // The group just made, until its page has taken the focus.
  const justMade = useRef<string | null>(null)
  const takeFocus = useCallback(() => {
    const mine = id !== null && justMade.current === id
    if (mine) justMade.current = null
    return mine
  }, [id])
  const onePanel = useMediaQuery(useTheme().breakpoints.down('lg'), { noSsr: true })
  const editable = canEdit(user.role)
  return (
    <>
      <PageHeader
        title="Groups"
        description="Which content a pilot or a study gets, language by language. Everyone else gets the normal content."
        actions={editable ? <Button onClick={() => setCreating(true)}>New group</Button> : undefined}
      />
      {editable ? (
        <NewGroupDialog
          open={creating}
          onClose={() => setCreating(false)}
          onCreated={(made) => {
            setCreating(false)
            toast.show('Group created')
            justMade.current = made.id
            void result.reload()
            void navigate(`/groups/${encodeURIComponent(made.id)}`)
          }}
        />
      ) : null}
      <Box sx={{ display: 'grid', gap: 1, mb: 2 }}>
        <Notice tone="info" role="note">
          <strong>Groups don&apos;t reach phones yet.</strong> You can prepare them here, but nothing on this page changes what any phone gets.
        </Notice>
        {editable ? null : <Muted>Contributors have read-only access to groups.</Muted>}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: onePanel ? 'minmax(0, 1fr)' : 'minmax(240px, 1fr) minmax(0, 3fr)',
        }}
      >
        <Box sx={{ ...panelSx, p: 1.25, ...(onePanel && id !== null ? { display: 'none' } : {}) }}>
          {result.status === 'loading' ? (
            <LoadState />
          ) : result.status === 'error' ? (
            <LoadFailure message={`Couldn't load the groups: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the groups" />
          ) : result.data.length === 0 ? (
            <Muted>There are no groups yet.</Muted>
          ) : (
            <GroupList groups={result.data} />
          )}
        </Box>
        <Box sx={{ minWidth: 0, ...(onePanel && id === null ? { display: 'none' } : {}) }}>
          {id !== null ? (
            <GroupPage key={id} id={id} onListChanged={result.reload} takeFocus={takeFocus} />
          ) : result.status === 'ready' && result.data.length > 0 ? (
            <Box sx={{ ...panelSx, p: 2.5 }}>
              <Muted>Choose a group from the list.</Muted>
            </Box>
          ) : null}
        </Box>
      </Box>
    </>
  )
}
