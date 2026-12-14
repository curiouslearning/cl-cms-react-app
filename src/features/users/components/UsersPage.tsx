import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { roleLabel, useCurrentUser } from '@/features/auth'
import { errorMessage, ROLES, useApi, type AllowedUser, type AllowedUserPatch, type Role } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Field, FieldGrid, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

const ROLE_OPTIONS: readonly { role: Role; label: string }[] = [
  { role: 'user', label: 'User — everything except user management' },
  { role: 'admin', label: 'Admin — everything' },
  { role: 'contributor', label: 'Contributor — upload only, read-only elsewhere' },
]

const roleOf = (value: string): Role => ROLES.find((r) => r === value) ?? 'user'

function AddUserCard({ onAdded }: { readonly onAdded: () => void }) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [role, setRole] = useState<Role>('user')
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
      await api.users.add({ email: email.trim(), note: note.trim(), role })
      toast.show('User added')
      setEmail('')
      setNote('')
      setRole('user')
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
              {ROLE_OPTIONS.map((o) => (
                <option key={o.role} value={o.role}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </FieldGrid>
        <Row>
          <Button type="submit" aria-disabled={busy || undefined}>
            Add user
          </Button>
        </Row>
        <CardDescription>Only users listed here can sign in. Roles come solely from this list.</CardDescription>
        <CardDescription>
          Deactivated users are not listed. Adding the email of a deactivated user brings back the same account and its history.
        </CardDescription>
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
  const me = useCurrentUser().email
  // Manifest v2 (spec 023, spec 044): users have no auto-add manifest, so the page loads users only.
  const result = useAsync(async () => ({ users: await api.users.list() }), [api])
  // After a deactivation the row and its button are gone: focus goes to the list's title at once (the list keeps
  // showing while it reloads, so the title is there).
  const title = useRef<HTMLHeadingElement>(null)
  const [deactivations, setDeactivations] = useState(0)
  const focused = useRef(0)
  useEffect(() => {
    if (result.status !== 'ready' || focused.current === deactivations) return
    focused.current = deactivations
    title.current?.focus()
  }, [result.status, deactivations])

  const update = async (user: AllowedUser, patch: AllowedUserPatch, success: string) => {
    try {
      const saved = await api.users.update(user.email, patch)
      result.setData((d) => ({ ...d, users: d.users.map((u) => (u.id === saved.id ? saved : u)) }))
      toast.show(success)
    } catch (e) {
      // The select is controlled by the loaded data, so it snaps back to the previous value.
      toast.show(errorMessage(e), 'error')
    }
  }

  // Removing deactivates (API spec 037-user-ids): the account and its id stay, and adding the email again brings it back.
  // One deactivation at a time, from the question to the answer: a second press while one is in flight does nothing.
  const deactivating = useRef(false)
  // The email being deactivated once confirmed: its button says "Deactivating…" and every Deactivate is aria-disabled.
  const [busy, setBusy] = useState<string | null>(null)
  const deactivate = async (user: AllowedUser) => {
    if (deactivating.current) return
    deactivating.current = true
    try {
      await confirmAndDeactivate(user)
    } finally {
      deactivating.current = false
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
      setDeactivations((n) => n + 1)
      result.reload()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader title="Users" />
      <AddUserCard onAdded={result.reload} />
      <Card aria-label="Allowed users">
        <CardTitle ref={title} tabIndex={-1}>
          Allowed users
        </CardTitle>
        {result.status === 'ready' ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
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
                    {u.email === me ? (
                      roleLabel(u.role)
                    ) : (
                      <NativeSelect
                        aria-label={`Role of ${u.email}`}
                        compact
                        value={u.role}
                        onChange={(e) => void update(u, { role: roleOf(e.target.value) }, 'Role updated')}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {roleLabel(r)}
                          </option>
                        ))}
                      </NativeSelect>
                    )}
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
                    ) : (
                      <Button
                        variant="destructive"
                        size="sm"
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
    </>
  )
}
