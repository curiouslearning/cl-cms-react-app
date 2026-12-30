import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { ApiError, errorMessage, isNotFound, useApi, type Group, type GroupChange, type GroupManifest, type GroupStatus } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { personText, purposeLabel, stateLabel } from '@/shared/lib/manifestLabels'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Code, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState } from '@/shared/ui/page'
import { panelSx } from '@/shared/ui/panel'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { EditGroupDialog, GiveManifestDialog } from './GroupDialogs'

const CHANGED = 'Someone else changed this group. It was loaded again, so check it and try again.'
const CHANGED_NOT_LOADED = "Someone else changed this group, but it couldn't be loaded again. Try again in a moment."
const BUSY = 'Another change is still being saved. Try again when it is done.'

/** The right panel: a region named by its `h2`, the group's name ("Group" while there is none), and the way back. */
function Panel({
  title,
  headingRef,
  chip,
  actions,
  children,
}: {
  readonly title: string
  readonly headingRef?: Ref<HTMLHeadingElement>
  readonly chip?: ReactNode
  readonly actions?: ReactNode
  readonly children: ReactNode
}) {
  const headingId = useId()
  return (
    <Box component="section" aria-labelledby={headingId} sx={{ ...panelSx, p: 2.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography component="h2" variant="h2" id={headingId} ref={headingRef} tabIndex={-1} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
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
export function GroupPage({
  id,
  onListChanged,
  takeFocus,
}: {
  readonly id: string
  readonly onListChanged: () => Promise<void>
  /** True once, for a group just made: its heading takes the focus the closed dialog left nowhere. */
  readonly takeFocus: () => boolean
}) {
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
        {isNotFound(result.error) || (result.error instanceof ApiError && result.error.status === 400) ? (
          // Trying again can't help: the address holds no id (400) or no group has it, and groups are never deleted.
          <Muted>This group doesn&apos;t exist. Check the address, or choose a group from the list.</Muted>
        ) : (
          <LoadFailure message={`Couldn't load the group: ${errorMessage(result.error)}`} onRetry={result.reload} retryLabel="Try again: load the group" />
        )}
      </Panel>
    )
  }
  return (
    <GroupView
      group={result.data}
      takeFocus={takeFocus}
      onChanged={(group) => {
        result.setData(() => group)
        void onListChanged()
      }}
      reload={async () => {
        // Not `result.reload()`: when that fails the error takes the group's place, and an open dialog goes with it.
        const read = api.groups.get(id).then(
          (group) => {
            result.setData(() => group)
            return true
          },
          () => false,
        )
        const [loaded] = await Promise.all([read, onListChanged()])
        return loaded
      }}
    />
  )
}

function GroupView({
  group,
  takeFocus,
  onChanged,
  reload,
}: {
  readonly group: Group
  readonly takeFocus: () => boolean
  /** Shows the group a write answered. */
  readonly onChanged: (group: Group) => void
  /** Reads the group and the list again; false when the group couldn't be read, and the one on screen stays. */
  readonly reload: () => Promise<boolean>
}) {
  const api = useApi()
  const user = useCurrentUser()
  const toast = useToast()
  const confirm = useConfirm()
  const names = useLanguageNames()
  const editable = canEdit(user.role)
  // One write at a time: a second while one runs is refused.
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [giving, setGiving] = useState(false)
  const giveButton = useRef<HTMLButtonElement>(null)
  const languages = names.status === 'ready' ? names.data : null

  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeFocus()) heading.current?.focus()
  }, [takeFocus])

  const statusButton = useRef<HTMLButtonElement>(null)
  // A group loaded again may no longer have the button used, so focus would be nowhere: the first action takes it, once
  // no dialog is open.
  const reloaded = useRef(false)
  useEffect(() => {
    if (!reloaded.current || editing || giving) return
    reloaded.current = false
    if (document.activeElement === null || document.activeElement === document.body) (giveButton.current ?? statusButton.current)?.focus()
  }, [group, editing, giving])

  /** Runs one write with the version shown; answers why it was refused, or null. A stale page reads the group again. */
  const write = async (what: string, done: string, run: (expectedVersion: number) => Promise<Group>): Promise<string | null> => {
    if (running.current) return BUSY
    running.current = true
    setBusy(true)
    try {
      onChanged(await run(group.version))
      toast.show(done)
      return null
    } catch (error) {
      const changed = error instanceof ApiError && error.code === 'GROUP_CHANGED'
      // A 404 too: the group or the manifest is no longer what the page shows.
      let loaded = true
      if (changed || isNotFound(error)) {
        reloaded.current = true
        loaded = await reload()
        if (!loaded) reloaded.current = false
      }
      if (changed) return loaded ? CHANGED : CHANGED_NOT_LOADED
      return `Couldn't ${what}: ${errorMessage(error)}${loaded ? '' : " (the group couldn't be loaded again)"}`
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const saveDetails = async (change: GroupChange) => {
    const refused = await write('save the name and description', 'Name and description saved', (version) => api.groups.update(group.id, change, version))
    if (refused === null) setEditing(false)
    return refused
  }

  const give = async (manifestId: string) => {
    const refused = await write('give the manifest', 'Manifest given', (version) => api.groups.give(group.id, manifestId, version))
    if (refused === null) setGiving(false)
    return refused
  }

  const takeAway = async (manifest: GroupManifest) => {
    if (running.current) return
    const language = languageNameOf(languages, manifest.langCode)
    const ok = await confirm({
      title: `Take ${manifest.name} away?`,
      description: `The group gets the normal content in ${language} again. The manifest itself stays.`,
      confirmLabel: 'Take away',
      destructive: true,
    })
    if (!ok) return
    const refused = await write('take the manifest away', 'Manifest taken away', (version) => api.groups.take(group.id, manifest.manifestId, version))
    if (refused === null) giveButton.current?.focus()
    else toast.show(refused, 'error')
  }

  // The button used is gone after a close or a reopen: focus goes to the other one once the answer renders.
  const focusStatus = useRef(false)
  useEffect(() => {
    if (!focusStatus.current) return
    focusStatus.current = false
    statusButton.current?.focus()
  }, [group.status])

  const setStatus = async (status: GroupStatus) => {
    if (running.current) return
    const closing = status === 'closed'
    if (
      closing &&
      !(await confirm({
        title: `Close ${group.name}?`,
        description: 'Its manifests stay listed. It takes no other change until it is reopened, and its code stays taken.',
        confirmLabel: 'Close group',
      }))
    ) {
      return
    }
    // Set before the write, so the render of its answer finds it.
    focusStatus.current = true
    const refused = await write(closing ? 'close the group' : 'reopen the group', closing ? 'Group closed' : 'Group reopened', (version) =>
      api.groups.update(group.id, { status }, version),
    )
    if (refused === null) return
    focusStatus.current = false
    toast.show(refused, 'error')
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(group.code)
      toast.show('Code copied')
    } catch {
      toast.show("Couldn't copy the code. Select it and copy it yourself.", 'error')
    }
  }

  return (
    <Panel
      title={group.name}
      headingRef={heading}
      chip={group.status === 'closed' ? <StatusChip tone="grey">Closed</StatusChip> : null}
      actions={
        !editable ? null : group.status === 'closed' ? (
          <Button key="reopen" ref={statusButton} size="sm" aria-disabled={busy || undefined} onClick={() => void setStatus('open')}>
            Reopen group
          </Button>
        ) : (
          <>
            <Button ref={giveButton} size="sm" aria-disabled={busy || undefined} onClick={() => (busy ? undefined : setGiving(true))}>
              Give a manifest
            </Button>
            <Button variant="outline" size="sm" aria-disabled={busy || undefined} onClick={() => (busy ? undefined : setEditing(true))}>
              Edit name and description
            </Button>
            <Button key="close" ref={statusButton} variant="outline" size="sm" aria-disabled={busy || undefined} onClick={() => void setStatus('closed')}>
              Close group
            </Button>
          </>
        )
      }
    >
      {editable ? (
        <>
          <EditGroupDialog group={group} open={editing} onClose={() => setEditing(false)} onSave={saveDetails} />
          <GiveManifestDialog group={group} names={languages} open={giving} onClose={() => setGiving(false)} onGive={give} />
        </>
      ) : null}
      <Box sx={{ display: 'grid', gap: 1 }}>
        <Row>
          <Box component="span" sx={{ typography: 'body2' }}>
            Code
          </Box>
          <Code>{group.code}</Code>
          <Button variant="outline" size="sm" onClick={() => void copyCode()}>
            Copy code
          </Button>
        </Row>
        <Box sx={{ typography: 'body2', color: 'text.secondary' }}>
          {`Version ${String(group.version)} · changed `}
          <LocalTime value={group.updatedAt} /> {`by ${personText(group.updatedBy)}`}
        </Box>
        {group.description ? <Muted>{group.description}</Muted> : null}
      </Box>
      <GroupManifests group={group} names={languages} busy={busy} onTakeAway={editable && group.status === 'open' ? (m) => void takeAway(m) : null} />
    </Panel>
  )
}

/** The languages with their own content, each with its manifest. What is not listed gets the normal content. */
function GroupManifests({
  group,
  names,
  busy,
  onTakeAway,
}: {
  readonly group: Group
  readonly names: ReadonlyMap<string, string> | null
  readonly busy: boolean
  /** Null when the reader may not change the group. */
  readonly onTakeAway: ((manifest: GroupManifest) => void) | null
}) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
      <Typography component="h3" variant="h3">
        What this group gets
      </Typography>
      {group.manifests.length === 0 ? (
        <Muted>This group has no manifests, so it gets the normal content in every language.</Muted>
      ) : (
        <>
          <Table label="Languages with their own content">
            <TableHeader>
              <TableRow>
                <TableHead>Language</TableHead>
                <TableHead>Manifest</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>State</TableHead>
                {onTakeAway ? <TableHead>Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.manifests.map((m) => {
                const purpose = purposeLabel(m.purpose)
                const state = stateLabel(m.state)
                return (
                  <TableRow key={m.langCode}>
                    <TableCell rowHeader>{`${languageNameOf(names, m.langCode)} (${m.langCode})`}</TableCell>
                    <TableCell>
                      <RouterLink to={`/manifests/${encodeURIComponent(m.manifestId)}`}>{m.name}</RouterLink>
                    </TableCell>
                    <TableCell>
                      <StatusChip tone={purpose.tone}>{purpose.label}</StatusChip>
                    </TableCell>
                    <TableCell>
                      <StatusChip tone={state.tone}>{state.label}</StatusChip>
                    </TableCell>
                    {onTakeAway ? (
                      <TableCell>
                        <Button variant="outline" size="sm" aria-label={`Take away ${m.name}`} aria-disabled={busy || undefined} onClick={() => onTakeAway(m)}>
                          Take away
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <Muted>Every other language gets the normal content.</Muted>
        </>
      )}
    </Box>
  )
}
