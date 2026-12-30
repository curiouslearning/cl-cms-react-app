import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { useStillChosen } from '@/features/current-language'
import { useApi, type Language, type Syllable } from '@/shared/api'
import { clean } from '@/shared/lib/text'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field } from '@/shared/ui/layout'
import { useToast } from '@/shared/ui/toast-context'

import { syllableTextProblem } from '../model/assetRules'
import { useFormAction } from './useFormAction'
import { AssetFormShell } from './AssetFormShell'

export interface SyllableFormProps {
  /** `null` to create one. */
  readonly syllable: Syllable | null
  readonly language: Language
  readonly editable: boolean
  readonly onSaved: (syllable: Syllable) => void
  /** `stillChosen` is false when another language was picked while the request ran. */
  readonly onCreated?: (syllable: Syllable, stillChosen: boolean) => void | Promise<void>
  /** A request started or ended; it lasts until what `onCreated` returns is settled. */
  readonly onBusy?: (busy: boolean) => void
  readonly onClose?: () => void
  readonly extra?: ReactNode
}

/** A syllable's text (1 to 100 characters), for the library's dialogs (spec 016, FR-021). */
export function SyllableForm({ syllable, language, editable, onSaved, onCreated, onBusy, onClose, extra }: SyllableFormProps) {
  const api = useApi()
  const toast = useToast()
  const stillChosen = useStillChosen()
  const id = useId()
  const [text, setText] = useState(syllable?.text ?? '')
  const [textError, setTextError] = useState<string | null>(null)
  const { busy, error, run } = useFormAction(onBusy)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = syllableTextProblem(text)
    setTextError(problem)
    if (problem) return
    void run(async () => {
      if (syllable) {
        onSaved(await api.syllables.update(syllable.id, { text: clean(text) }))
        toast.show('Syllable saved')
      } else {
        const created = await api.syllables.create({ languageCode: language.code, text: clean(text) })
        toast.show(`Syllable "${created.text}" created`)
        await onCreated?.(created, stillChosen(language.code))
      }
    })
  }

  return (
    <AssetFormShell
      language={language}
      itemLanguage={syllable?.languageCode}
      editable={editable}
      readOnlyNote="Contributors have read-only access to the library."
      submitLabel={syllable ? 'Save' : 'Create syllable'}
      busy={busy}
      error={error}
      onSubmit={submit}
      onClose={onClose}
      extra={extra}
    >
      <Field>
        <Label htmlFor={`${id}-text`}>Text</Label>
        <Input
          id={`${id}-text`}
          dir="auto"
          lang={language.code}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={textError ? true : undefined}
          aria-describedby={textError ? `${id}-text-error` : undefined}
          autoComplete="off"
        />
        {textError ? <ErrorText id={`${id}-text-error`}>{textError}</ErrorText> : null}
      </Field>
    </AssetFormShell>
  )
}
