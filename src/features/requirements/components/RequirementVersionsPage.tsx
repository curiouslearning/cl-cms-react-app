import Stack from '@mui/material/Stack'
import { Fragment, useState } from 'react'
import { Link as RouterDomLink } from 'react-router'

import { isAdmin, useCurrentUser } from '@/features/auth'
import {
  errorMessage,
  useApi,
  type RequirementLogEntry,
  type RequirementVersion,
  type RequirementVersionSummary,
} from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Muted, Row } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { Notice } from '@/shared/ui/notice'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { activityLibraryPath, builderPath, scopeName, SOURCE_LABELS, waitingVersion } from '../model/requirements'
import { RulesTable } from './RequirementTables'
import { useScope } from './useScope'

const describeEntry = (entry: RequirementLogEntry) =>
  entry.action === 'saved'
    ? `Saved version ${String(entry.revision)} (${SOURCE_LABELS[entry.source]})${entry.note ? `: ${entry.note}` : ''}`
    : `Activated version ${String(entry.revision)}${entry.previousRevision === null ? '' : ` (was ${String(entry.previousRevision)})`}`

/** A version from an uploaded ZIP that isn't used yet (finding 9), above the versions. */
function WaitingNotice({ versions, admin }: { readonly versions: readonly RequirementVersionSummary[]; readonly admin: boolean }) {
  const waiting = waitingVersion(versions)
  if (waiting === null) return null
  return (
    <Notice tone="info" role="note">
      Version {waiting.revision} came with a ZIP uploaded by {waiting.savedBy} and isn't used yet.{' '}
      {admin ? 'Activate it below to check against it.' : 'An admin can activate it.'}
    </Notice>
  )
}

/** Every version of a game's or a book's list, which one is active, and the change log (piece 11, D3). */
export function RequirementVersionsPage() {
  const api = useApi()
  const toast = useToast()
  const confirm = useConfirm()
  const admin = isAdmin(useCurrentUser().role)
  const scope = useScope()
  const { engineSlug, coreSlug } = scope

  const result = useAsync(async () => {
    const [versions, log] = await Promise.all([
      api.requirements.versions({ engineSlug, coreSlug }),
      api.requirements.log({ engineSlug, coreSlug }),
    ])
    return { versions, log }
  }, [api, engineSlug, coreSlug])

  const [shown, setShown] = useState<RequirementVersion | null>(null)

  const show = async (revision: number) => {
    if (shown?.revision === revision) {
      setShown(null)
      return
    }
    try {
      setShown(await api.requirements.version(scope, revision))
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  const activate = async (revision: number) => {
    const ok = await confirm({
      title: `Make version ${String(revision)} the active one?`,
      description: `From now on, ${scopeName(scope)} is checked against version ${String(revision)}. You can switch back at any time.`,
      confirmLabel: 'Activate',
    })
    if (!ok) return
    try {
      await api.requirements.activate(scope, revision)
      toast.show(`Version ${String(revision)} is now active`)
      result.reload()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Requirement versions"
        description={`Every saved version of the list for ${scopeName(scope)}. Only the active version is used.`}
        actions={
          <Row gap={1}>
            {admin ? (
              <Button asChild variant="outline" size="sm">
                <RouterDomLink to={builderPath(scope)}>Edit list</RouterDomLink>
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={activityLibraryPath(scope)}>Back to the activity library</RouterDomLink>
            </Button>
          </Row>
        }
      />
      {result.status === 'ready' ? (
        <Stack sx={{ gap: 2 }}>
          <WaitingNotice versions={result.data.versions} admin={admin} />
          {result.data.versions.length === 0 ? (
            <Muted>No versions saved yet.{coreSlug === null ? ' The game uses its built-in draft, if it has one.' : ''}</Muted>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Where from</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Rules</TableHead>
                  <TableHead>Saved</TableHead>
                  <TableHead>By</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.versions.map((version) => (
                  <Fragment key={version.revision}>
                    <TableRow selected={version.active}>
                      <TableCell>
                        {version.revision} {version.active ? <Badge variant="success">active</Badge> : null}
                      </TableCell>
                      <TableCell>{SOURCE_LABELS[version.source]}</TableCell>
                      <TableCell>{version.note || <Muted>none</Muted>}</TableCell>
                      <TableCell>{version.ruleCount}</TableCell>
                      <TableCell>
                        <LocalTime value={version.savedAt} />
                      </TableCell>
                      <TableCell>{version.savedBy}</TableCell>
                      <TableCell>
                        <Row gap={0.5}>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-expanded={shown?.revision === version.revision}
                            onClick={() => void show(version.revision)}
                          >
                            {shown?.revision === version.revision ? 'Hide rules' : 'Show rules'}
                          </Button>
                          {admin && !version.active ? (
                            <Button variant="outline" size="sm" onClick={() => void activate(version.revision)}>
                              Activate
                            </Button>
                          ) : null}
                        </Row>
                      </TableCell>
                    </TableRow>
                    {shown?.revision === version.revision ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          <RulesTable rules={shown.rules} />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          )}

          <SectionCard title="Change log">
            {result.data.log.length === 0 ? (
              <Muted>Nothing yet.</Muted>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Who</TableHead>
                    <TableHead>What</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.data.log.map((entry, index) => (
                    <TableRow key={`${entry.at}-${String(index)}`}>
                      <TableCell>
                        <LocalTime value={entry.at} />
                      </TableCell>
                      <TableCell>{entry.by}</TableCell>
                      <TableCell>{describeEntry(entry)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCard>
        </Stack>
      ) : (
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      )}
    </>
  )
}
