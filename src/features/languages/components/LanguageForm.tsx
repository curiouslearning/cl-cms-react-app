import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage, useApi, type LanguageWithCounts } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { useToast } from '@/shared/ui/toast-context'

import { normalizeCode, validateLanguage, type LanguageFormValues } from '../model/languageRules'
import { useLanguagesOutlet } from '../model/outlet'

const EMPTY: LanguageFormValues = { code: '', displayName: '', displayNameNative: '', description: '' }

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
        <p className="text-muted-foreground text-sm">There is no language with the code "{code}".</p>
        <Link to="/languages" className="text-primary text-sm underline underline-offset-4">
          Back to languages
        </Link>
      </Card>
    )
  }
  return <LanguageFormCard key={existing.code} existing={existing} />
}

function LanguageFormCard({ existing }: { readonly existing: LanguageWithCounts | null }) {
  const api = useApi()
  const toast = useToast()
  const navigate = useNavigate()
  const { reload } = useLanguagesOutlet()
  const isNew = existing === null
  const [values, setValues] = useState<LanguageFormValues>(existing ?? EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    firstField.current?.focus()
  }, [])

  const set = (field: keyof LanguageFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const problem = validateLanguage(values, isNew)
    setError(problem)
    if (problem) return
    const input = {
      displayName: values.displayName.trim(),
      displayNameNative: values.displayNameNative.trim(),
      description: values.description.trim(),
    }
    setSaving(true)
    try {
      if (existing) {
        await api.languages.update(existing.code, input)
        toast.show('Language updated')
      } else {
        await api.languages.create({ ...input, code: normalizeCode(values.code) })
        toast.show('Language added — it can now receive content uploads')
      }
      reload()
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
      <form className="grid gap-3" onSubmit={(e) => void submit(e)} noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="lf-code">Lang code{isNew ? '' : ' (not editable)'}</Label>
            <Input
              id="lf-code"
              ref={isNew ? firstField : undefined}
              value={values.code}
              onChange={set('code')}
              disabled={!isNew}
              placeholder="haitian-creole"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="lf-display">Display name</Label>
            <Input
              id="lf-display"
              ref={isNew ? undefined : firstField}
              value={values.displayName}
              onChange={set('displayName')}
              placeholder="Haitian Creole"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="lf-native">Native name</Label>
            <Input id="lf-native" value={values.displayNameNative} onChange={set('displayNameNative')} placeholder="Kreyòl Ayisyen" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="lf-desc">Description</Label>
            <Input id="lf-desc" value={values.description} onChange={set('description')} />
          </div>
        </div>
        {isNew ? (
          <p className="text-muted-foreground text-sm">
            <strong>Note:</strong> the lang code can NOT be changed in the future — pick it carefully. Once saved, content
            can be uploaded for this language.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm font-semibold">
            {error}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>
            {isNew ? 'Add language' : 'Save changes'}
          </Button>
          <Button asChild variant="outline">
            <Link to="/languages">Cancel</Link>
          </Button>
        </div>
      </form>
    </Card>
  )
}
