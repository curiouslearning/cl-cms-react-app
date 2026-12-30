import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useEffect, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { panelSx } from '@/shared/ui/panel'

import { NewManifestDialog } from './ManifestDialogs'
import { ManifestList } from './ManifestList'
import { ManifestPage } from './ManifestPage'

/**
 * Git Issue 123 (R-52) and 116 (US1): the Manifests page, two panels as the design draws them. The list (read once, and
 * again after each change) is on the left; on the right, the manifest of `/manifests/:id`, or a prompt to choose one at
 * `/manifests`. Below `lg` one panel shows at a time: two side by side leave the games table too little room. The route is the parent of both addresses, so choosing another
 * manifest keeps the list as it is.
 */
export function ManifestsPage() {
  const api = useApi()
  const user = useCurrentUser()
  const id = useMatch('/manifests/:id')?.params.id ?? null
  const result = useAsync(() => api.gameManifests.list(), [api])
  const hasManifests = result.status === 'ready' && result.data.length > 0
  const editable = canEdit(user.role)
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const listRef = useRef<HTMLElement>(null)
  const onePanel = useMediaQuery(useTheme().breakpoints.down('lg'), { noSsr: true })
  // The manifest shown now, which a delete that ends after the person chose another one must not leave.
  const shown = useRef(id)
  useEffect(() => {
    shown.current = id
  })
  // After a delete the manifest's panel is gone, and focus with it: back to the list, which takes it.
  const leaveDeleted = async (deleted: string) => {
    void result.reload()
    if (shown.current !== deleted) return
    await navigate('/manifests')
    listRef.current?.focus()
  }
  return (
    <>
      <PageHeader
        title="Manifests"
        description="The games each manifest lists, and the version of each part it pins. A language's manifest is what Publish ships."
        actions={editable ? <Button onClick={() => setCreating(true)}>New manifest</Button> : undefined}
      />
      {editable ? (
        <NewManifestDialog
          open={creating}
          onClose={() => setCreating(false)}
          onCreated={(made) => {
            setCreating(false)
            void result.reload()
            void navigate(`/manifests/${encodeURIComponent(made.id)}`)
          }}
        />
      ) : null}
      {editable ? null : (
        <Box sx={{ mb: 2 }}>
          <Muted>Contributors have read-only access to manifests.</Muted>
        </Box>
      )}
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
            <LoadFailure message={`Couldn't load the manifests: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the manifests" />
          ) : result.data.length === 0 ? (
            <Box sx={{ p: 1.25 }}>
              <Muted>
                There are no manifests yet. Each language gets its language manifest when it is added on{' '}
                <RouterLink to="/languages">Languages</RouterLink>.
              </Muted>
            </Box>
          ) : (
            <ManifestList ref={listRef} manifests={result.data} />
          )}
        </Box>
        <Box sx={{ minWidth: 0, ...(onePanel && id === null ? { display: 'none' } : {}) }}>
          {id !== null ? (
            <ManifestPage key={id} id={id} onListChanged={result.reload} onDeleted={() => void leaveDeleted(id)} />
          ) : hasManifests ? (
            <Box sx={{ ...panelSx, p: 2.5 }}>
              <Muted>Choose a manifest from the list.</Muted>
            </Box>
          ) : null}
        </Box>
      </Box>
    </>
  )
}
