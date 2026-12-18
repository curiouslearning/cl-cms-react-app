import Box from '@mui/material/Box'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type GameManifestSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { Code, Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { gamesText, personText, purposeLabel } from '../model/manifestWords'

/**
 * Git Issue 123 (R-52): every manifest, in the API's order (by language, the language manifest first). Each name opens
 * the manifest; changes happen there.
 */
export function ManifestsPage() {
  const api = useApi()
  const user = useCurrentUser()
  const result = useAsync(() => api.gameManifests.list(), [api])
  return (
    <>
      <PageHeader title="Manifests" description="The games each manifest lists, and the version of each part it pins. A language's manifest is what Publish ships." />
      {canEdit(user.role) ? null : (
        <Box sx={{ mb: 2 }}>
          <Muted>Contributors have read-only access to manifests.</Muted>
        </Box>
      )}
      {result.status === 'loading' ? (
        <LoadState />
      ) : result.status === 'error' ? (
        <LoadFailure message={`Couldn't load the manifests: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the manifests" />
      ) : result.data.length === 0 ? (
        <Muted>
          There are no manifests yet. Each language gets its language manifest when it is added on{' '}
          <RouterLink to="/languages">Languages</RouterLink>.
        </Muted>
      ) : (
        <ManifestTable manifests={result.data} />
      )}
    </>
  )
}

function ManifestTable({ manifests }: { readonly manifests: readonly GameManifestSummary[] }) {
  const names = useLanguageNames()
  const nameOf = (code: string) => languageNameOf(names.status === 'ready' ? names.data : null, code)
  return (
    <SectionCard title="All manifests" padding="compact">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Manifest</TableHead>
            <TableHead>Language</TableHead>
            <TableHead>Purpose</TableHead>
            <TableHead>Version</TableHead>
            <TableHead>Games</TableHead>
            <TableHead>Last changed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {manifests.map((m) => {
            const purpose = purposeLabel(m.purpose)
            return (
              <TableRow key={m.id}>
                <TableCell rowHeader>
                  <RouterLink to={`/manifests/${encodeURIComponent(m.id)}`} underline="hover">
                    {m.name}
                  </RouterLink>
                </TableCell>
                <TableCell>
                  {nameOf(m.langCode)} <Code>{m.langCode}</Code>
                </TableCell>
                <TableCell>
                  <StatusChip tone={purpose.tone}>{purpose.label}</StatusChip>
                </TableCell>
                <TableCell>{`v${String(m.version)}`}</TableCell>
                <TableCell>{gamesText(m)}</TableCell>
                <TableCell>
                  <LocalTime value={m.updatedAt} /> by {personText(m.updatedBy)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </SectionCard>
  )
}
