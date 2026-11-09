import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useRefreshLanguages } from '@/features/current-language'
import { errorMessage, LANGUAGE_SCRIPTS, useApi, type LanguageDirection, type LanguageScript, type LanguageWithCounts } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { NativeSelect } from '@/shared/ui/native-select'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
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
import { useLanguagesOutlet } from './outlet'

const EMPTY: LanguageFormValues = {
  code: '',
  displayName: '',
  displayNameNative: '',
  description: '',
  script: DEFAULT_SCRIPT,
  direction: DEFAULT_DIRECTION,
}

/** Add (`/languages/new`) or edit (`/languages/:code/edit`) a language, below the Languages table. */
export function LanguageForm() {
  const { code } = useParams()
  const { languages } = useLanguagesOutlet()
  if (code === undefined) return <LanguageFormCard key="__new__" existing={null} />
  const existing = languages.find((l) => l.code === code)
  if (!existing) {
    return (
      <Card>
        <CardTitle>Language not found</CardTitle>
        <Muted>There is no language with the code "{code}".</Muted>
        <RouterLink to="/languages">Back to languages</RouterLink>
      </Card>
    )
  }
  return <LanguageFormCard key={existing.code} existing={existing} />
}

const scriptOf = (value: string, fallback: LanguageScript): LanguageScript => LANGUAGE_SCRIPTS.find((s) => s === value) ?? fallback
const directionOf = (value: string, fallback: LanguageDirection): LanguageDirection =>
  DIRECTION_OPTIONS.find((o) => o.value === value)?.value ?? fallback

function LanguageFormCard({ existing }: { readonly existing: LanguageWithCounts | null }) {
  const api = useApi()
  const toast = useToast()
  const navigate = useNavigate()
  const { reload } = useLanguagesOutlet()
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
      reload()
      // The header's picker shows the new or renamed language at once (spec 007, T036).
      refreshLanguages()
      await navigate('/languages')
    } catch (e) {
      setError(errorMessage(e))
      setSaving(false)
    }
  }

  const title = existing ? `Edit language — ${existing.code}` : 'Add language'
  return (
    <Card aria-label={title}>
      <CardTitle>{title}</CardTitle>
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
            <Link to="/languages">Cancel</Link>
          </Button>
        </Row>
      </Stack>
    </Card>
  )
}
