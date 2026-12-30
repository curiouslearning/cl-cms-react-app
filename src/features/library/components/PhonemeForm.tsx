import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { useStillChosen } from '@/features/current-language'
import { useApi, type Language, type Phoneme } from '@/shared/api'
import { clean } from '@/shared/lib/text'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field } from '@/shared/ui/layout'
import { useToast } from '@/shared/ui/toast-context'

import { phonemeIpaProblem, phonemeLabelProblem } from '../model/assetRules'
import { useFormAction } from './useFormAction'
import { AssetFormShell } from './AssetFormShell'

export interface PhonemeFormProps {
  /** `null` to create one. */
  readonly phoneme: Phoneme | null
  readonly language: Language
  readonly editable: boolean
  readonly onSaved: (phoneme: Phoneme) => void
  /** `stillChosen` is false when another language was picked while the request ran. */
  readonly onCreated?: (phoneme: Phoneme, stillChosen: boolean) => void | Promise<void>
  /** A request started or ended; it lasts until what `onCreated` returns is settled. */
  readonly onBusy?: (busy: boolean) => void
  readonly onClose?: () => void
  readonly extra?: ReactNode
}

/** A phoneme's label (required) and IPA (optional), for the library's dialogs (spec 016, FR-021). */
export function PhonemeForm({ phoneme, language, editable, onSaved, onCreated, onBusy, onClose, extra }: PhonemeFormProps) {
  const api = useApi()
  const toast = useToast()
  const stillChosen = useStillChosen()
  const id = useId()
  const [label, setLabel] = useState(phoneme?.label ?? '')
  const [ipa, setIpa] = useState(phoneme?.ipa ?? '')
  const [labelError, setLabelError] = useState<string | null>(null)
  const [ipaError, setIpaError] = useState<string | null>(null)
  const { busy, error, run } = useFormAction(onBusy)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = phonemeLabelProblem(label)
    const ipaIssue = phonemeIpaProblem(ipa)
    setLabelError(problem)
    setIpaError(ipaIssue)
    if (problem || ipaIssue) return
    void run(async () => {
      if (phoneme) {
        onSaved(await api.phonemes.update(phoneme.id, { label: clean(label), ipa: clean(ipa) === '' ? null : clean(ipa) }))
        toast.show('Phoneme saved')
      } else {
        const created = await api.phonemes.create({ languageCode: language.code, label: clean(label), ...(clean(ipa) === '' ? {} : { ipa: clean(ipa) }) })
        toast.show(`Phoneme "${created.label}" created`)
        await onCreated?.(created, stillChosen(language.code))
      }
    })
  }

  return (
    <AssetFormShell
      language={language}
      itemLanguage={phoneme?.languageCode}
      editable={editable}
      readOnlyNote="Contributors have read-only access to the library."
      submitLabel={phoneme ? 'Save' : 'Create phoneme'}
      busy={busy}
      error={error}
      onSubmit={submit}
      onClose={onClose}
      extra={extra}
    >
      <Field>
        <Label htmlFor={`${id}-label`}>Label</Label>
        <Input
          id={`${id}-label`}
          dir="auto"
          lang={language.code}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          aria-invalid={labelError ? true : undefined}
          aria-describedby={labelError ? `${id}-label-error` : undefined}
          autoComplete="off"
        />
        {labelError ? <ErrorText id={`${id}-label-error`}>{labelError}</ErrorText> : null}
      </Field>
      <Field>
        <Label htmlFor={`${id}-ipa`}>IPA</Label>
        <Input
          id={`${id}-ipa`}
          dir="ltr"
          lang="und-fonipa"
          value={ipa}
          onChange={(e) => setIpa(e.target.value)}
          aria-invalid={ipaError ? true : undefined}
          aria-describedby={ipaError ? `${id}-ipa-error` : undefined}
          autoComplete="off"
        />
        {ipaError ? <ErrorText id={`${id}-ipa-error`}>{ipaError}</ErrorText> : null}
      </Field>
    </AssetFormShell>
  )
}
