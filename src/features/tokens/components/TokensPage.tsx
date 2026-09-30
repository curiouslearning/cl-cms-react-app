import { useId, useRef, useState, type FormEvent } from 'react'

import { canEdit, isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type CreatedToken, type McpToken, type TokenPermission } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { fmtShortTime } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { TokenRevealDialog } from './TokenRevealDialog'

function PermissionBadge({ permission }: { readonly permission: TokenPermission }) {
  return permission === 'edit' ? (
    <Badge variant="warning" title="Uploads plus promote/demote, version notes, manifest edits">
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
            <span className="sr-only">Actions</span>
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
              <code className="bg-muted rounded px-1.5 text-xs">crmcp_…{t.last4}</code>
            </TableCell>
            <TableCell className="text-muted-foreground">{fmtShortTime(t.createdAt)}</TableCell>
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
      <form className="grid gap-3" onSubmit={(e) => void submit(e)} noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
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
          </div>
          <fieldset className="grid gap-1.5">
            <legend className="text-muted-foreground mb-1.5 text-xs font-medium">Permission</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name={`${id}-perm`} value="upload" checked={permission === 'upload'} onChange={() => setPermission('upload')} />
              Upload only <span className="text-muted-foreground">(uploads + read tools)</span>
            </label>
            {allowEdit ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name={`${id}-perm`} value="edit" checked={permission === 'edit'} onChange={() => setPermission('edit')} />
                Edit <span className="text-muted-foreground">(also promote/demote, notes, manifests)</span>
              </label>
            ) : null}
          </fieldset>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit">Create token</Button>
          <span id={`${id}-error`} role="alert" className="text-destructive text-sm font-semibold">
            {error}
          </span>
        </div>
      </form>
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
      <PageHeader title="MCP tokens" />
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
            <p className="text-muted-foreground text-sm">No tokens yet — create one above.</p>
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
          {byOwner.size === 0 ? <p className="text-muted-foreground text-sm">No tokens exist.</p> : null}
          {[...byOwner.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([owner, tokens]) => (
              <section key={owner} aria-label={`Tokens of ${owner}`}>
                <h3 className="mt-2 text-sm font-semibold">
                  {owner} <span className="text-muted-foreground font-normal">({tokens.length})</span>
                </h3>
                <TokenTable tokens={tokens} onDelete={(t) => void remove(t, true)} />
              </section>
            ))}
        </Card>
      ) : null}
      <TokenRevealDialog created={created} onClose={() => setCreated(null)} />
    </>
  )
}
