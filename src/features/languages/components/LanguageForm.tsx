import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { useRefreshLanguages } from '@/features/current-language'
import { errorMessage, LANGUAGE_SCRIPTS, useApi, type LanguageDirection, type LanguageScript, type LanguageWithCounts } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { useAsync } from '@/shared/hooks/useAsync'
import { Card } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { NativeSelect } from '@/shared/ui/native-select'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import {
  DEFAULT_DIRECTION,
  DEFAULT_SCRIPT,
  DIRECTION_OPTIONS,
  normalizeCode,
  seedSummary,
  validateLanguage,
  type LanguageFormValues,
} from '../model/languageRules'

const EMPTY: LanguageFormValues = {
  code: '',
  displayName: '',
  displayNameNative: '',
  description: '',
  script: DEFAULT_SCRIPT,
  direction: DEFAULT_DIRECTION,
}

/**
 * Where the form returns after Cancel or a save (spec 077, US3): the language's page when it was opened from there
 * (its "Edit language" link passes `state.from`), otherwise the Languages list.
 */
function useReturnPath(): string {
  const state: unknown = useLocation().state
  const from = typeof state === 'object' && state !== null ? Object.getOwnPropertyDescriptor(state, 'from')?.value : undefined
  return typeof from === 'string' && from.startsWith('/languages/') ? from : '/languages'
}

/** Add (`/languages/new`) or edit (`/languages/:code/edit`) a language: a page of its own (spec 077, US3). */
export function LanguageForm() {
  const { code } = useParams()
  const api = useApi()
  const returnPath = useReturnPath()
  const result = useAsync(() => (code === undefined ? Promise.resolve(null) : api.languages.listWithCounts()), [api, code])
  if (code === undefined) return <LanguageFormPage key="__new__" existing={null} returnPath={returnPath} />
  if (result.status === 'loading') return <LoadState />
  if (result.status === 'error') {
    return <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again loading the language" />
  }
  const existing = result.data?.find((l) => l.code === code)
  if (!existing) {
    return (
      <>
        <PageHeader title="Language not found" />
        <Muted>There is no language with the code "{code}".</Muted>
        <RouterLink to="/languages">Back to languages</RouterLink>
      </>
    )
  }
  return <LanguageFormPage key={existing.code} existing={existing} returnPath={returnPath} />
}

const scriptOf = (value: string, fallback: LanguageScript): LanguageScript => LANGUAGE_SCRIPTS.find((s) => s === value) ?? fallback
const directionOf = (value: string, fallback: LanguageDirection): LanguageDirection =>
  DIRECTION_OPTIONS.find((o) => o.value === value)?.value ?? fallback

function LanguageFormPage({ existing, returnPath }: { readonly existing: LanguageWithCounts | null; readonly returnPath: string }) {
  const api = useApi()
  const toast = useToast()
  const navigate = useNavigate()
  const refreshLanguages = useRefreshLanguages()
  const isNew = existing === null
  const [values, setValues] = useState<LanguageFormValues>(existing ?? EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [seed, setSeed] = useState(false)
  const codeHelp = useId()
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    firstField.current?.focus()
  }, [])

  const set = (field: keyof LanguageFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }))

  /** The language exists by now: a failed seed is reported, not an error of the create (it can be retried from the row). */
  const seedAfterCreate = async (code: string) => {
    try {
      toast.show(`Language created (in setup). ${seedSummary(await api.languages.seedFromTemplate(code))}`)
    } catch (e) {
      toast.show(
        `Language created, but seeding from the English template failed: ${errorMessage(e)} Use "Seed from template" on its row to try again.`,
        'error',
      )
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const problem = validateLanguage(values, isNew)
    setError(problem)
    if (problem) return
    const input = {
      displayName: values.displayName.trim(),
      displayNameNative: values.displayNameNative.trim(),
      description: values.description.trim(),
      script: values.script,
      direction: values.direction,
    }
    setSaving(true)
    try {
      if (existing) {
        await api.languages.update(existing.code, input)
        toast.show('Language updated')
      } else {
        const code = normalizeCode(values.code)
        await api.languages.create({ ...input, code })
        if (seed) await seedAfterCreate(code)
        else toast.show('Language created (in setup)')
      }
      // The header's picker shows the new or renamed language at once (spec 007, T036).
      refreshLanguages()
      await navigate(returnPath)
    } catch (e) {
      setError(errorMessage(e))
      setSaving(false)
    }
  }

  const title = existing ? `Edit language — ${existing.code}` : 'Add language'
  return (
    <>
      <PageHeader title={title} />
      <Card aria-label={title}>
        <Stack component="form" onSubmit={(e) => void submit(e)} noValidate sx={{ gap: 1.5 }}>
          <FieldGrid>
            <Field>
              <Label htmlFor="lf-code">Language code</Label>
              <Input
                id="lf-code"
                aria-describedby={codeHelp}
                ref={isNew ? firstField : undefined}
                value={values.code}
                onChange={set('code')}
                disabled={!isNew}
                placeholder="haitian-creole"
              />
              <Muted id={codeHelp}>Cannot be changed after creation</Muted>
            </Field>
            <Field>
              <Label htmlFor="lf-display">Display name</Label>
              <Input
                id="lf-display"
                ref={isNew ? undefined : firstField}
                value={values.displayName}
                onChange={set('displayName')}
                placeholder="Haitian Creole"
              />
            </Field>
            <Field>
              <Label htmlFor="lf-native">Native name</Label>
              <Input id="lf-native" value={values.displayNameNative} onChange={set('displayNameNative')} placeholder="Kreyòl Ayisyen" />
            </Field>
            <Field>
              <Label htmlFor="lf-desc">Description</Label>
              <Input id="lf-desc" value={values.description} onChange={set('description')} />
            </Field>
            <Field>
              <Label htmlFor="lf-script">Script</Label>
              <NativeSelect id="lf-script" value={values.script} onChange={(e) => setValues((v) => ({ ...v, script: scriptOf(e.target.value, v.script) }))}>
                {LANGUAGE_SCRIPTS.map((script) => (
                  <option key={script} value={script}>
                    {script}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <Label htmlFor="lf-direction">Direction</Label>
              <NativeSelect
                id="lf-direction"
                value={values.direction}
                onChange={(e) => setValues((v) => ({ ...v, direction: directionOf(e.target.value, v.direction) }))}
              >
                {DIRECTION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </FieldGrid>
          {isNew ? (
            <FormControlLabel
              control={<Checkbox checked={seed} onChange={(e) => setSeed(e.target.checked)} />}
              label="Seed asset lists from the English template"
            />
          ) : null}
          {error ? (
            <ErrorText>
              {error}
            </ErrorText>
          ) : null}
          <Row>
            <Button type="submit" disabled={saving}>
              {isNew ? 'Create language' : 'Save changes'}
            </Button>
            <Button asChild variant="outline">
              <Link to={returnPath}>Cancel</Link>
            </Button>
          </Row>
        </Stack>
      </Card>
    </>
  )
}
