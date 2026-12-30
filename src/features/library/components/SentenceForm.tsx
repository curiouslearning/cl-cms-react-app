import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { useStillChosen } from '@/features/current-language'
import { useApi, type Language, type Sentence } from '@/shared/api'
import { clean } from '@/shared/lib/text'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field } from '@/shared/ui/layout'
import { Textarea } from '@/shared/ui/textarea'
import { useToast } from '@/shared/ui/toast-context'

import { sentenceGlossProblem, sentenceTextProblem } from '../model/assetRules'
import { useFormAction } from './useFormAction'
import { AssetFormShell } from './AssetFormShell'

export interface SentenceFormProps {
  /** `null` to create one. */
  readonly sentence: Sentence | null
  readonly language: Language
  readonly editable: boolean
  readonly onSaved: (sentence: Sentence) => void
  /** `stillChosen` is false when another language was picked while the request ran. */
  readonly onCreated?: (sentence: Sentence, stillChosen: boolean) => void | Promise<void>
  /** A request started or ended; it lasts until what `onCreated` returns is settled. */
  readonly onBusy?: (busy: boolean) => void
  readonly onClose?: () => void
  readonly extra?: ReactNode
}

/** A sentence's text (1 to 500 characters) and optional gloss, for the library's dialogs (spec 016, FR-021). */
export function SentenceForm({ sentence, language, editable, onSaved, onCreated, onBusy, onClose, extra }: SentenceFormProps) {
  const api = useApi()
  const toast = useToast()
  const stillChosen = useStillChosen()
  const id = useId()
  const [text, setText] = useState(sentence?.text ?? '')
  const [gloss, setGloss] = useState(sentence?.gloss ?? '')
  const [textError, setTextError] = useState<string | null>(null)
  const [glossError, setGlossError] = useState<string | null>(null)
  const { busy, error, run } = useFormAction(onBusy)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = sentenceTextProblem(text)
    const glossIssue = sentenceGlossProblem(gloss)
    setTextError(problem)
    setGlossError(glossIssue)
    if (problem || glossIssue) return
    void run(async () => {
      if (sentence) {
        // `null` clears the gloss.
        onSaved(await api.sentences.update(sentence.id, { text: clean(text), gloss: clean(gloss) === '' ? null : clean(gloss) }))
        toast.show('Sentence saved')
      } else {
        const created = await api.sentences.create({ languageCode: language.code, text: clean(text), ...(clean(gloss) === '' ? {} : { gloss: clean(gloss) }) })
        toast.show('Sentence created')
        await onCreated?.(created, stillChosen(language.code))
      }
    })
  }

  return (
    <AssetFormShell
      language={language}
      itemLanguage={sentence?.languageCode}
      editable={editable}
      readOnlyNote="Contributors have read-only access to the library."
      submitLabel={sentence ? 'Save' : 'Create sentence'}
      busy={busy}
      error={error}
      onSubmit={submit}
      onClose={onClose}
      extra={extra}
    >
      <Field>
        <Label htmlFor={`${id}-text`}>Text</Label>
        <Textarea
          id={`${id}-text`}
          dir="auto"
          lang={language.code}
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={textError ? true : undefined}
          aria-describedby={textError ? `${id}-text-error` : undefined}
        />
        {textError ? <ErrorText id={`${id}-text-error`}>{textError}</ErrorText> : null}
      </Field>
      <Field>
        <Label htmlFor={`${id}-gloss`}>Gloss</Label>
        <Input
          id={`${id}-gloss`}
          dir="auto"
          lang={language.code}
          value={gloss}
          onChange={(e) => setGloss(e.target.value)}
          aria-invalid={glossError ? true : undefined}
          aria-describedby={glossError ? `${id}-gloss-error` : undefined}
          autoComplete="off"
        />
        {glossError ? <ErrorText id={`${id}-gloss-error`}>{glossError}</ErrorText> : null}
      </Field>
    </AssetFormShell>
  )
}
