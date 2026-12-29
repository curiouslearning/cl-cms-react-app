import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { roleLabel, useCurrentUser } from '@/features/auth'
import { ApiError, errorMessage, isReviewer, ROLES, useApi, type AllowedUser, type AllowedUserPatch, type Role } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Field, FieldGrid, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { LanguageChoice } from './LanguageChoice'
import { ReviewLanguagesDialog } from './ReviewLanguagesDialog'

const ROLE_OPTIONS: readonly { role: Role; label: string }[] = [
  { role: 'user', label: 'User — everything except user management' },
  { role: 'admin', label: 'Admin — everything' },
  { role: 'contributor', label: 'Contributor — upload only, read-only elsewhere' },
  // Git Issue 61 (R-59): the one place an outside reviewer is let in.
  { role: 'asset-reviewer', label: 'Asset reviewer — text, pictures and recordings of their languages only' },
  { role: 'game-reviewer', label: 'Game reviewer — games of their languages only' },
]

const CHANGED = 'This reviewer was changed meanwhile.'

const roleOf = (value: string): Role => ROLES.find((r) => r === value) ?? 'user'

/** The levels an admin may give: the reviewers' only where the server lets them in, and always the one `held` now. */
const offered = (role: Role, canAddReviewers: boolean, held?: Role): boolean => canAddReviewers || !isReviewer(role) || role === held

function AddUserCard({ canAddReviewers, onAdded }: { readonly canAddReviewers: boolean; readonly onAdded: () => void }) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [role, setRole] = useState<Role>('user')
  const [reviewLanguages, setReviewLanguages] = useState<readonly string[]>([])
  // One add at a time: a second press while one is in flight sends nothing.
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    if (!email.trim()) {
      toast.show('Enter email', 'error')
      return
    }
    inFlight.current = true
    setBusy(true)
    try {
      await api.users.add({ email: email.trim(), note: note.trim(), role, ...(isReviewer(role) ? { reviewLanguages } : {}) })
      toast.show('User added')
      setEmail('')
      setNote('')
      setRole('user')
      setReviewLanguages([])
      onAdded()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Card aria-label="Add user">
      <CardTitle>Add user</CardTitle>
      <Stack component="form" onSubmit={(e) => void submit(e)} noValidate sx={{ gap: 1.5 }}>
        <FieldGrid>
          <Field>
            <Label htmlFor={`${id}-email`}>Email</Label>
            <Input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="person@example.org" />
          </Field>
          <Field>
            <Label htmlFor={`${id}-note`}>Note</Label>
            <Input id={`${id}-note`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reviewer" />
          </Field>
          <Field>
            <Label htmlFor={`${id}-role`}>Permission level</Label>
            <NativeSelect id={`${id}-role`} value={role} onChange={(e) => setRole(roleOf(e.target.value))}>
              {ROLE_OPTIONS.filter((o) => offered(o.role, canAddReviewers)).map((o) => (
                <option key={o.role} value={o.role}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </FieldGrid>
        {isReviewer(role) ? <LanguageChoice value={reviewLanguages} onChange={setReviewLanguages} /> : null}
        <Row>
          <Button type="submit" aria-disabled={busy || undefined}>
            Add user
          </Button>
        </Row>
        <CardDescription>Only users listed here can sign in. Roles come solely from this list.</CardDescription>
        <CardDescription>Deactivated users stay listed. Reactivate brings back the same account and its history.</CardDescription>
      </Stack>
    </Card>
  )
}

/** Admin-only allowlist of people who can sign in (US8). */
export function UsersPage() {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  // The API refuses an admin's change of their own role and their own deactivation: their row offers neither.
  const { email: me, canAddReviewers = false } = useCurrentUser()
  // Manifest v2 (spec 023, spec 044): users have no auto-add manifest, so the page loads users only.
  const result = useAsync(async () => ({ users: await api.users.list() }), [api])
  // After a deactivation or a reactivation the row stays, its action now the opposite one: once the list has reloaded,
  // focus goes back to that row's action button. So it does when a save of the languages finds no active reviewer any
  // more, as their "Change languages" is gone (Git Issue 181). Once only: a later load (after "Try again") leaves focus alone. And
  // only if focus is still on that button or nowhere: an admin who moved on while the list reloaded keeps their place.
  const actions = useRef(new Map<string, HTMLButtonElement>())
  const actionRef = (email: string) => (button: HTMLButtonElement | null) => {
    if (button) actions.current.set(email, button)
    else actions.current.delete(email)
  }
  // The reviewer whose languages are being changed (Git Issue 61). A copy for each opening, so that a save still running
  // from an earlier one is told apart from the dialog open now (Git Issue 181).
  const [languagesOf, setLanguagesOf] = useState<AllowedUser | null>(null)
  const [changed, setChanged] = useState<{ readonly email: string } | null>(null)
  const focused = useRef<{ readonly email: string } | null>(null)
  useEffect(() => {
    if (result.status !== 'ready' || !changed || focused.current === changed) return
    focused.current = changed
    const button = actions.current.get(changed.email)
    if (document.activeElement === document.body || document.activeElement === button) button?.focus()
  }, [result.status, changed])

  const save = async (user: AllowedUser, patch: AllowedUserPatch, success: string) => {
    const saved = await api.users.update(user.email, patch)
    result.setData((d) => ({ ...d, users: d.users.map((u) => (u.id === saved.id ? saved : u)) }))
    toast.show(success)
  }
  // Between staff and reviewer a change of role takes something away for good, so it asks first (Git Issue 61).
  const confirmRole = (user: AllowedUser, role: Role): Promise<boolean> => {
    if (isReviewer(user.role) === isReviewer(role)) return Promise.resolve(true)
    return confirm({
      title: `Change ${user.email} from ${roleLabel(user.role)} to ${roleLabel(role)}?`,
      description: isReviewer(role)
        ? 'They lose every staff page at once and see only their review page, with the languages you then give them. Their access tokens are deleted.'
        : `They become staff, with everything the ${roleLabel(role)} role may see and do. Their list of languages to review is cleared.`,
      confirmLabel: 'Change role',
      destructive: true,
    })
  }
  const changeRole = async (user: AllowedUser, role: Role) => {
    if (!(await confirmRole(user, role))) return
    try {
      await save(user, { role, expectedRole: user.role }, 'Role updated')
    } catch (e) {
      // The select is controlled by the loaded data, so it snaps back. The list then loads again: another admin may have
      // changed the user, or the change may have been saved although its answer was lost.
      toast.show(errorMessage(e), 'error')
      await result.reload()
    }
  }

  // Removing deactivates (API spec 037-user-ids): the account and its id stay, and adding the email again brings it back.
  // One deactivation or reactivation at a time, from the press until the list has reloaded: a second press while one is
  // in flight does nothing.
  const changing = useRef(false)
  // The email being deactivated (once confirmed) or reactivated: its button says "Deactivating…" or "Reactivating…" and
  // every row action is aria-disabled.
  const [busy, setBusy] = useState<string | null>(null)
  // A 409 on Reactivate (already active) or a 404 on Deactivate (already deactivated) means another admin changed the
  // user since the list loaded: reload, so the row shows where they are now and offers the action that fits. Any other
  // failure changed nothing.
  const reloadIfStale = async (error: unknown, ...stale: readonly (404 | 409)[]) => {
    if (error instanceof ApiError && stale.some((status) => status === error.status)) await result.reload()
  }
  // Chosen from the role and the languages the dialog opened with, so both are sent too: a language another admin took
  // away meanwhile is not given back (Git Issue 61). When the user was changed meanwhile (409, or 404 once deactivated),
  // the dialog goes on from the reviewer as they are now, so the next save can succeed (Git Issue 181). The change can
  // be this admin's own: an earlier save cancelled out of, or one whose answer was lost.
  const saveLanguages = async (user: AllowedUser, reviewLanguages: readonly string[], isOpen: () => boolean) => {
    const row = result.status === 'ready' ? result.data.users.find((u) => u.id === user.id) : undefined
    try {
      // The row has changed since the dialog opened: the API would refuse this save, so it is not sent.
      if (row && (row.role !== user.role || row.reviewLanguages.join() !== user.reviewLanguages.join())) throw new ApiError(CHANGED, 409)
      await save(user, { reviewLanguages, expectedRole: user.role, expectedReviewLanguages: user.reviewLanguages }, 'Languages updated')
    } catch (e) {
      if (!(e instanceof ApiError && (e.status === 404 || e.status === 409))) throw e
      const users = await api.users.list().catch(() => null)
      const now = users?.find((u) => u.id === user.id && u.status === 'active' && isReviewer(u.role))
      const focusIsSomewhere = document.activeElement !== document.body
      if (users) result.setData((d) => ({ ...d, users }))
      if (!isOpen()) {
        // Cancelled out of meanwhile: there is no dialog to go on in, so the reason alone is said. Focus may be on the
        // row's "Change languages", which goes away with the reviewer: it then goes to the row's action.
        if (users && !now && focusIsSomewhere) setChanged({ email: user.email })
        throw e
      }
      if (!now) {
        // No reviewer to go on with. The dialog closes, and as the row's "Change languages" may be gone, focus goes to its
        // action; both in one update, so that focus is free by then.
        setLanguagesOf(null)
        setChanged({ email: user.email })
        toast.show(`Languages of ${user.email} not saved: ${errorMessage(e)}`, 'error')
        return
      }
      setLanguagesOf((open) => (open === user ? now : open))
      throw new Error(`${CHANGED} The languages shown are the ones they have now; choose again and save.`)
    }
  }
  const deactivate = async (user: AllowedUser) => {
    if (changing.current) return
    changing.current = true
    try {
      await confirmAndDeactivate(user)
    } finally {
      changing.current = false
    }
  }
  const reactivate = async (user: AllowedUser) => {
    if (changing.current) return
    changing.current = true
    try {
      await confirmAndReactivate(user)
    } finally {
      changing.current = false
    }
  }
  // Reactivating re-adds the email with the role and note the row shows: the API brings back the same account (Git Issue
  // 117). It asks first, like Deactivate (George's decision, 16 Dec 2026).
  const confirmAndReactivate = async (user: AllowedUser) => {
    const ok = await confirm({
      title: `Reactivate user "${user.email}"?`,
      description: `They will be able to sign in again as ${roleLabel(user.role)}.`,
      confirmLabel: 'Reactivate',
    })
    if (!ok) return
    setBusy(user.email)
    try {
      await api.users.add({ email: user.email, note: user.note ?? '', role: user.role, ...(isReviewer(user.role) ? { reviewLanguages: user.reviewLanguages } : {}) })
      toast.show('Reactivated')
      // Awaited, so the guard holds until the row shows the new status: a second press before that sends nothing.
      await result.reload()
      setChanged({ email: user.email })
    } catch (e) {
      toast.show(errorMessage(e), 'error')
      await reloadIfStale(e, 409)
    } finally {
      setBusy(null)
    }
  }
  const confirmAndDeactivate = async (user: AllowedUser) => {
    const ok = await confirm({
      title: `Deactivate user "${user.email}"?`,
      description: 'They will no longer be able to sign in. Adding the email again brings back the same account.',
      confirmLabel: 'Deactivate',
      destructive: true,
    })
    if (!ok) return
    setBusy(user.email)
    try {
      await api.users.remove(user.email)
      toast.show('Deactivated')
      await result.reload()
      setChanged({ email: user.email })
    } catch (e) {
      toast.show(errorMessage(e), 'error')
      await reloadIfStale(e, 404)
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader title="Users" />
      <AddUserCard canAddReviewers={canAddReviewers} onAdded={result.reload} />
      <Card aria-label="All users">
        <CardTitle>All users</CardTitle>
        {result.status === 'ready' ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Added by</TableHead>
                <TableHead>
                  <VisuallyHidden>Actions</VisuallyHidden>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.data.users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    {u.status === 'active' ? (
                      <StatusChip tone="green">Active</StatusChip>
                    ) : (
                      <Row>
                        <StatusChip tone="grey">Deactivated</StatusChip>
                        {/* The decoder lets a deactivated user come without the time (null): then no empty time is shown. */}
                        {u.deactivatedAt ? (
                          <Muted>
                            <LocalTime value={u.deactivatedAt} />
                          </Muted>
                        ) : null}
                      </Row>
                    )}
                  </TableCell>
                  <TableCell>
                    {/* Room for the longest role, and two lines for a few languages: a narrow page scrolls the table sideways. */}
                    <Box sx={{ minWidth: '9rem' }}>
                      {u.email === me || u.status === 'deactivated' ? (
                        roleLabel(u.role)
                      ) : (
                        <NativeSelect
                          aria-label={`Role of ${u.email}`}
                          compact
                          value={u.role}
                          onChange={(e) => void changeRole(u, roleOf(e.target.value))}
                        >
                          {ROLES.filter((r) => offered(r, canAddReviewers, u.role)).map((r) => (
                            <option key={r} value={r}>
                              {roleLabel(r)}
                            </option>
                          ))}
                        </NativeSelect>
                      )}
                      {isReviewer(u.role) ? (
                        <Row>
                          <Muted>{u.reviewLanguages.length > 0 ? `Languages: ${u.reviewLanguages.join(', ')}` : 'No languages: they see nothing yet'}</Muted>
                          {u.status === 'active' ? (
                            <Button variant="link" size="sm" aria-label={`Change languages of ${u.email}`} onClick={() => setLanguagesOf({ ...u })}>
                              Change languages
                            </Button>
                          ) : null}
                        </Row>
                      ) : null}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Muted>{u.note ?? ''}</Muted>
                  </TableCell>
                  <TableCell>
                    <Muted>{u.addedBy ?? ''}</Muted>
                  </TableCell>
                  <TableCell>
                    {u.email === me ? (
                      <Muted>You</Muted>
                    ) : u.status === 'deactivated' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        ref={actionRef(u.email)}
                        aria-label={busy === u.email ? `Reactivating ${u.email}` : `Reactivate ${u.email}`}
                        aria-disabled={busy !== null || undefined}
                        onClick={() => void reactivate(u)}
                      >
                        {busy === u.email ? 'Reactivating…' : 'Reactivate'}
                      </Button>
                    ) : (
                      <Button
                        variant="destructive"
                        size="sm"
                        ref={actionRef(u.email)}
                        aria-label={busy === u.email ? `Deactivating ${u.email}` : `Deactivate ${u.email}`}
                        aria-disabled={busy !== null || undefined}
                        onClick={() => void deactivate(u)}
                      >
                        {busy === u.email ? 'Deactivating…' : 'Deactivate'}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : result.status === 'error' ? (
          <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again loading the users" />
        ) : (
          <LoadState />
        )}
      </Card>
      {languagesOf ? (
        <ReviewLanguagesDialog
          user={languagesOf}
          onSave={(reviewLanguages, isOpen) => saveLanguages(languagesOf, reviewLanguages, isOpen)}
          onClose={() => setLanguagesOf(null)}
        />
      ) : null}
    </>
  )
}
