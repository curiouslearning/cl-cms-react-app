import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type ReactNode } from 'react'

import { isAdmin, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App } from '@/shared/api'
import { engineLinkedOf, type EngineLinked } from '@/shared/api/schemaErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Label } from '@/shared/ui/label'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState } from '@/shared/ui/page'
import { useConfirm } from '@/shared/ui/confirm-context'
import { useToast } from '@/shared/ui/toast-context'

import { appPath } from '../model/appRules'
import { engineOptions, linkChange, type LinkChange } from '../model/engineLink'

/** The select's value for "Not linked" (a `<select>` value is a string). */
const NONE = ''

type Failure = { readonly kind: 'linked'; readonly linked: EngineLinked } | { readonly kind: 'message'; readonly message: string }

function FailureText({ failure }: { readonly failure: Failure }) {
  if (failure.kind === 'message') return <ErrorText>{failure.message}</ErrorText>
  const { engineSlug, appId, appName } = failure.linked
  return (
    <ErrorText>
      The engine &quot;{engineSlug}&quot; is already linked to {appName === null ? 'another app' : <>the app &quot;{appName}&quot;</>}.{' '}
      {appId === null ? null : (
        <RouterLink to={appPath(appId)} underline="always">
          Open {appName ?? 'that app'}
        </RouterLink>
      )}
    </ErrorText>
  )
}

/** What the toast says after a save. */
function savedText(name: string, change: Exclude<LinkChange, { kind: 'none' }>): string {
  switch (change.kind) {
    case 'link':
      return `App "${name}" linked to the engine "${change.to}"`
    case 'move':
      return `App "${name}" moved to the engine "${change.to}"`
    case 'unlink':
      return `App "${name}" unlinked from the engine "${change.from}"`
    default: {
      const unexpected: never = change
      return unexpected
    }
  }
}

/** A move or an unlink leaves the old engine without a schema, so it asks first (spec 053, FR-006); a first link does not. */
function confirmation(name: string, change: Exclude<LinkChange, { kind: 'none' | 'link' }>) {
  const description = `The engine "${change.from}" will have no gameplay data schema until an app is linked to it. The schema versions and contents stay with this app.`
  return change.kind === 'move'
    ? { title: `Move "${name}" to the engine "${change.to}"?`, description, confirmLabel: 'Move' }
    : { title: `Unlink "${name}" from the engine "${change.from}"?`, description, confirmLabel: 'Unlink' }
}

/** Admins: pick the app's engine (or none) and save it (spec 053, US2 and US3). */
function EnginePicker({ app, onSaved }: { readonly app: App; readonly onSaved: (app: App) => void }) {
  const api = useApi()
  const toast = useToast()
  const confirm = useConfirm()
  const id = useId()
  const choices = useAsync(() => Promise.all([api.content.engines(), api.apps.list()]), [api])
  const [picked, setPicked] = useState<string>(app.engineSlug ?? NONE)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const inFlight = useRef(false)

  // A refused save's reason stays on screen whatever the picker shows next: "already linked" reloads the engines,
  // and that reload can fail.
  const failureText = failure === null ? null : <FailureText failure={failure} />
  const withFailure = (body: ReactNode) => (
    <Stack sx={{ gap: 1 }}>
      {body}
      {failureText}
    </Stack>
  )
  if (choices.status === 'loading') return withFailure(<LoadState />)
  if (choices.status === 'error') {
    return withFailure(
      <LoadFailure message={`Couldn't load the engines: ${errorMessage(choices.error)}`} onRetry={choices.reload} retryLabel="Try again to load the engines" />,
    )
  }
  const [engines, apps] = choices.data
  if (engines.length === 0) return withFailure(<Muted>No engine has been uploaded yet, so there is nothing to link.</Muted>)

  const options = engineOptions(engines, apps, app.id)
  const change = linkChange(app.engineSlug, picked === NONE ? null : picked)
  const unchanged = change.kind === 'none'

  const saveLink = async () => {
    if (inFlight.current || change.kind === 'none') return
    inFlight.current = true
    if (change.kind !== 'link' && !(await confirm(confirmation(app.name, change)))) {
      inFlight.current = false
      return
    }
    setBusy(true)
    setFailure(null)
    try {
      const saved = await api.apps.update(app.id, { engineSlug: picked === NONE ? null : picked })
      onSaved(saved)
      toast.show(savedText(saved.name, change))
    } catch (e) {
      const linked = engineLinkedOf(e)
      setFailure(linked === null ? { kind: 'message', message: errorMessage(e) } : { kind: 'linked', linked })
      // The picker's "linked to" marks were out of date: read them again, and go back to the current link, as the
      // refused engine can no longer be picked.
      if (linked !== null) {
        setPicked(app.engineSlug ?? NONE)
        choices.reload()
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Stack sx={{ gap: 1 }}>
      <Stack sx={{ gap: 0.5, maxWidth: '28rem' }}>
        <Label htmlFor={`${id}-engine`}>Engine</Label>
        <NativeSelect id={`${id}-engine`} value={picked} disabled={busy} onChange={(e) => {
            setPicked(e.target.value)
            setFailure(null)
          }}>
          <option value={NONE}>Not linked</option>
          {options.map((option) => (
            <option key={option.slug} value={option.slug} disabled={option.heldBy !== null}>
              {option.heldBy === null ? option.label : `${option.label} — linked to ${option.heldBy}`}
            </option>
          ))}
        </NativeSelect>
      </Stack>
      <Row>
        <Button
          size="sm"
          aria-disabled={busy || unchanged || undefined}
          aria-describedby={unchanged ? `${id}-unchanged` : undefined}
          onClick={() => void saveLink()}
        >
          {busy ? 'Saving…' : 'Save engine'}
        </Button>
        {unchanged ? <Muted id={`${id}-unchanged`}>Pick another engine to save.</Muted> : null}
      </Row>
      {failureText}
    </Stack>
  )
}

/** The app's engine link (spec 053): which engine's gameplay data schema the app holds (API spec 040). */
export function EngineLinkCard({ app, onChange }: { readonly app: App; readonly onChange: (app: App) => void }) {
  const user = useCurrentUser()
  const id = useId()
  const admin = isAdmin(user.role)

  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Engine</CardTitle>
      {app.engineSlug === null ? (
        <>
          <Typography variant="body2">This app is not linked to an engine.</Typography>
          <Muted>{admin ? 'Link it to the engine whose gameplay data it describes.' : 'An admin links it to its engine.'}</Muted>
        </>
      ) : (
        <Typography variant="body2">
          This app&apos;s active schema version is the gameplay data schema of the engine &quot;{app.engineSlug}&quot;.
        </Typography>
      )}
      {admin ? <EnginePicker app={app} onSaved={onChange} /> : null}
    </Card>
  )
}
