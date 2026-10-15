import Stack from '@mui/material/Stack'
import { useId, useState, type FormEvent } from 'react'

import { errorMessage, ROLES, useApi, type AllowedUser, type AllowedUserPatch, type Role } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Field, FieldGrid, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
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

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!email.trim()) {
      toast.show('Enter email', 'error')
      return
    }
    try {
      await api.users.add({ email: email.trim(), note: note.trim(), role })
      toast.show('User added')
      setEmail('')
      onAdded()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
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
          <Button type="submit">Add user</Button>
        </Row>
        <CardDescription>Only users listed here can sign in. Roles come solely from this list.</CardDescription>
      </Stack>
    </Card>
  )
}

/** Admin-only allowlist of people who can sign in (US8). */
export function UsersPage() {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const result = useAsync(async () => {
    const [users, manifests] = await Promise.all([api.users.list(), api.manifests.list()])
    return { users, manifests }
  }, [api])

  const update = async (user: AllowedUser, patch: AllowedUserPatch, success: string) => {
    try {
      const saved = await api.users.update(user.email, patch)
      result.setData((d) => ({ ...d, users: d.users.map((u) => (u.email === saved.email ? saved : u)) }))
      toast.show(success)
    } catch (e) {
      // The select is controlled by the loaded data, so it snaps back to the previous value.
      toast.show(errorMessage(e), 'error')
    }
  }

  const remove = async (user: AllowedUser) => {
    const ok = await confirm({
      title: `Remove user "${user.email}"?`,
      description: 'They will no longer be able to sign in.',
      confirmLabel: 'Remove',
      destructive: true,
    })
    if (!ok) return
    try {
      await api.users.remove(user.email)
      toast.show('Removed')
      result.reload()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <>
      <PageHeader title="User Management" />
      <AddUserCard onAdded={result.reload} />
      <Card aria-label="Allowed users">
        <CardTitle>Allowed users</CardTitle>
        {result.status === 'ready' ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Auto-add manifest</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Added by</TableHead>
                <TableHead>
                  <VisuallyHidden>Actions</VisuallyHidden>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.data.users.map((u) => (
                <TableRow key={u.email}>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <NativeSelect
                      aria-label={`Role of ${u.email}`}
                      compact
                      value={u.role}
                      onChange={(e) => void update(u, { role: roleOf(e.target.value) }, 'Role updated')}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </NativeSelect>
                  </TableCell>
                  <TableCell>
                    <NativeSelect
                      aria-label={`Auto-add manifest of ${u.email}`}
                      compact
                      value={u.autoAddManifest ?? ''}
                      onChange={(e) => void update(u, { autoAddManifest: e.target.value || null }, 'Auto-add manifest updated')}
                    >
                      <option value="">—</option>
                      {result.data.manifests.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                          {m.type === 'language' && m.langCode ? ` (${m.langCode})` : ''}
                        </option>
                      ))}
                    </NativeSelect>
                  </TableCell>
                  <TableCell>
                    <Muted>{u.note ?? ''}</Muted>
                  </TableCell>
                  <TableCell>
                    <Muted>{u.addedBy ?? ''}</Muted>
                  </TableCell>
                  <TableCell>
                    <Button variant="destructive" size="sm" aria-label={`Remove ${u.email}`} onClick={() => void remove(u)}>
                      Remove
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
        )}
      </Card>
    </>
  )
}
