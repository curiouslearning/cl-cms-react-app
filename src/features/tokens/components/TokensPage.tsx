import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type FormEvent } from 'react'

import { canEdit, isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type CreatedToken, type McpToken, type TokenPermission } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Code, ErrorText, Field, FieldGrid, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { TokenRevealDialog } from './TokenRevealDialog'

function PermissionBadge({ permission }: { readonly permission: TokenPermission }) {
  return permission === 'edit' ? (
    <Badge variant="warning" title="Uploads plus edits: version notes, content and the language library">
      edit
    </Badge>
  ) : (
    <Badge variant="success" title="Upload tools + read-only tools">
      upload only
    </Badge>
  )
}

function TokenTable({ tokens, onDelete }: { readonly tokens: readonly McpToken[]; readonly onDelete: (token: McpToken) => void }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Permission</TableHead>
          <TableHead>Token</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>
            <VisuallyHidden>Actions</VisuallyHidden>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tokens.map((t) => (
          <TableRow key={t.id}>
            <TableCell>{t.name}</TableCell>
            <TableCell>
              <PermissionBadge permission={t.permission} />
            </TableCell>
            <TableCell>
              <Code>crmcp_…{t.last4}</Code>
            </TableCell>
            <TableCell>
              <Muted>
                <LocalTime value={t.createdAt} />
              </Muted>
            </TableCell>
            <TableCell>
              <Button variant="destructive" size="sm" aria-label={`Delete token ${t.name}`} onClick={() => onDelete(t)}>
                Delete
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function PermissionLabel({ name, detail }: { readonly name: string; readonly detail: string }) {
  return (
    <Typography variant="body2">
      {name}{' '}
      <Typography component="span" variant="body2" color="textSecondary">
        {detail}
      </Typography>
    </Typography>
  )
}

function CreateTokenCard({ allowEdit, onCreated }: { readonly allowEdit: boolean; readonly onCreated: (created: CreatedToken) => void }) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [permission, setPermission] = useState<TokenPermission>('upload')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Give the token a name')
      nameRef.current?.focus()
      return
    }
    setError('')
    try {
      const created = await api.tokens.create({ name: name.trim(), permission: allowEdit && permission === 'edit' ? 'edit' : 'upload' })
      setName('')
      onCreated(created)
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <Card aria-label="Create MCP token">
      <CardTitle>Create MCP token</CardTitle>
      <CardDescription>
        Personal API tokens authenticate MCP clients against <code>/mcp</code> (as <code>Authorization: Bearer &lt;token&gt;</code> or{' '}
        <code>x-api-key</code>). Actions performed with a token are attributed to you. The token value is shown <strong>once</strong>{' '}
        at creation — store it safely.
      </CardDescription>
      <Stack component="form" onSubmit={(e) => void submit(e)} noValidate sx={{ gap: 1.5 }}>
        <FieldGrid>
          <Field>
            <Label htmlFor={`${id}-name`}>Token name</Label>
            <Input
              id={`${id}-name`}
              ref={nameRef}
              value={name}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${id}-error`}
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
              placeholder="e.g. wordgarden upload bot"
            />
          </Field>
          <FormControl component="fieldset">
            <FormLabel component="legend" sx={{ fontSize: '0.75rem', fontWeight: 500, mb: 0.5 }}>
              Permission
            </FormLabel>
            <RadioGroup name={`${id}-perm`} value={permission} onChange={(e) => setPermission(e.target.value === 'edit' ? 'edit' : 'upload')}>
              <FormControlLabel
                value="upload"
                control={<Radio size="small" />}
                label={<PermissionLabel name="Upload only" detail="(uploads + read tools)" />}
              />
              {allowEdit ? (
                <FormControlLabel
                  value="edit"
                  control={<Radio size="small" />}
                  label={<PermissionLabel name="Edit" detail="(also edits content and the language library)" />}
                />
              ) : null}
            </RadioGroup>
          </FormControl>
        </FieldGrid>
        <Row gap={1.5}>
          <Button type="submit">Create token</Button>
          <ErrorText id={`${id}-error`}>
            {error}
          </ErrorText>
        </Row>
      </Stack>
    </Card>
  )
}

export function TokensPage() {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const admin = isAdmin(user.role)
  const result = useAsync(async () => {
    const [own, all] = await Promise.all([api.tokens.listOwn(), admin ? api.tokens.listAll() : Promise.resolve(null)])
    return { own, all }
  }, [api, admin])
  const [created, setCreated] = useState<CreatedToken | null>(null)

  const remove = async (token: McpToken, any: boolean) => {
    const owner = any ? ` owned by ${token.ownerEmail}` : ''
    const ok = await confirm({
      title: `Delete token "${token.name}" (…${token.last4})${owner}?`,
      description: 'Any MCP client using it loses access immediately.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await (any ? api.tokens.removeAny(token.id) : api.tokens.removeOwn(token.id))
      toast.show('Token deleted')
      result.reload()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  const byOwner = new Map<string, McpToken[]>()
  if (result.status === 'ready') {
    for (const t of result.data.all ?? []) byOwner.set(t.ownerEmail, [...(byOwner.get(t.ownerEmail) ?? []), t])
  }

  return (
    <>
      <PageHeader title="MCP & developer tools" />
      <CreateTokenCard
        allowEdit={canEdit(user.role)}
        onCreated={(token) => {
          setCreated(token)
          result.reload()
        }}
      />
      <Card aria-label="Your tokens">
        <CardTitle>Your tokens</CardTitle>
        {result.status === 'ready' ? (
          result.data.own.length === 0 ? (
            <Muted>No tokens yet — create one above.</Muted>
          ) : (
            <TokenTable tokens={result.data.own} onDelete={(t) => void remove(t, false)} />
          )
        ) : (
          <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
        )}
      </Card>
      {admin && result.status === 'ready' ? (
        <Card aria-label="All tokens (admin)">
          <CardTitle>All tokens (admin)</CardTitle>
          {byOwner.size === 0 ? <Muted>No tokens exist.</Muted> : null}
          {[...byOwner.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([owner, tokens]) => (
              <section key={owner} aria-label={`Tokens of ${owner}`}>
                <Typography component="h3" variant="body2" sx={{ fontWeight: 600, mt: 1 }}>
                  {owner} <Typography component="span" variant="body2" color="textSecondary">({tokens.length})</Typography>
                </Typography>
                <TokenTable tokens={tokens} onDelete={(t) => void remove(t, true)} />
              </section>
            ))}
        </Card>
      ) : null}
      <TokenRevealDialog created={created} onClose={() => setCreated(null)} />
    </>
  )
}
