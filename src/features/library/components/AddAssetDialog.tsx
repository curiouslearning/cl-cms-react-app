import { useState, type ReactNode } from 'react'

import { GraphemeForm } from '@/features/graphemes'
import { WordForm } from '@/features/words'
import { errorMessage, useApi, type AssetType, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { AudioFileField } from '@/shared/ui/audio-file-field'
import { Button } from '@/shared/ui/button'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { LoadState } from '@/shared/ui/page'

import { hasOwnAudio, nounOf } from '../model/assetTypes'
import { AssetDialog } from './AssetDialog'
import { PhonemeForm } from './PhonemeForm'
import { SentenceForm } from './SentenceForm'
import { SyllableForm } from './SyllableForm'

export interface AddAssetDialogProps {
  readonly type: AssetType
  readonly language: Language
  readonly onClose: () => void
  /**
   * An item was created (and its audio uploaded, when one was chosen). `stillChosen` is false when another language was
   * picked meanwhile: the host should not select the item then.
   */
  readonly onAdded: (id: string, stillChosen: boolean) => void
  /** The tags a new word starts with (Git Issue 41: what the recording worklist asks for). */
  readonly startTags?: readonly string[]
  /** What the item is for, above the form. */
  readonly note?: ReactNode
  /** Where to add the audio when the item was created without it. */
  readonly audioLater?: string
}

/**
 * "Add or upload" (spec 016, FR-021, FR-022): the create form of the tab's type in a dialog, with an optional audio file
 * for words, syllables and sentences. After the item exists the audio is uploaded; if that fails the item stays created
 * and the dialog says so (US4 scenario 2).
 */
export function AddAssetDialog({
  type,
  language,
  onClose,
  onAdded,
  startTags = [],
  note,
  audioLater = 'It is selected in the list: add the audio from its panel.',
}: AddAssetDialogProps) {
  const api = useApi()
  const noun = nounOf(type).toLowerCase()
  const [file, setFile] = useState<File | null>(null)
  // From the create to the end of the audio's upload, as the form waits for `created`.
  const [busy, setBusy] = useState(false)
  // The item exists but its audio was not saved: what to tell the person.
  const [partial, setPartial] = useState<string | null>(null)

  const uploadAudio = (id: string, chosen: File): Promise<unknown> => {
    switch (type) {
      case 'word':
        return api.words.uploadAudio(id, chosen)
      case 'syllable':
        return api.syllables.uploadAudio(id, chosen)
      case 'sentence':
        return api.sentences.uploadAudio(id, chosen)
      case 'grapheme':
      case 'phoneme':
        return Promise.resolve()
      default: {
        const exhaustive: never = type
        return exhaustive
      }
    }
  }

  const created = async (id: string, stillChosen: boolean) => {
    if (file && hasOwnAudio(type)) {
      try {
        await uploadAudio(id, file)
      } catch (error) {
        setPartial(`The ${noun} was created, but its audio was not saved: ${errorMessage(error)}`)
        onAdded(id, stillChosen)
        return
      }
    }
    onAdded(id, stillChosen)
    onClose()
  }

  const extra = hasOwnAudio(type) ? <AudioFileField label="Audio file (optional)" file={file} onChange={setFile} /> : undefined
  return (
    <AssetDialog title={`Add a ${noun}`} description={`Create a ${noun} in ${language.displayName}.`} onClose={onClose} busy={busy}>
      {partial ? (
        <>
          <ErrorText>{partial}</ErrorText>
          <Muted>{audioLater}</Muted>
          <Row>
            <Button onClick={onClose}>Done</Button>
          </Row>
        </>
      ) : (
        <>
          {note ? <Muted>{note}</Muted> : null}
          <Form type={type} language={language} startTags={startTags} extra={extra} onClose={onClose} onBusy={setBusy} onCreated={created} />
        </>
      )}
    </AssetDialog>
  )
}

interface FormProps {
  readonly type: AssetType
  readonly language: Language
  readonly startTags: readonly string[]
  readonly extra: ReactNode
  readonly onClose: () => void
  readonly onBusy: (busy: boolean) => void
  readonly onCreated: (id: string, stillChosen: boolean) => Promise<void>
}

function Form({ type, language, startTags, extra, onClose, onBusy, onCreated }: FormProps) {
  const noop = () => undefined
  switch (type) {
    case 'grapheme':
      return <GraphemeForm bare grapheme={null} language={language} editable onSaved={noop} onClose={onClose} onBusy={onBusy} onCreated={(g, still) => onCreated(g.id, still)} />
    case 'phoneme':
      return <PhonemeForm phoneme={null} language={language} editable onSaved={noop} onClose={onClose} onBusy={onBusy} onCreated={(p, still) => onCreated(p.id, still)} />
    case 'syllable':
      return <SyllableForm syllable={null} language={language} editable onSaved={noop} onClose={onClose} onBusy={onBusy} extra={extra} onCreated={(s, still) => onCreated(s.id, still)} />
    case 'sentence':
      return <SentenceForm sentence={null} language={language} editable onSaved={noop} onClose={onClose} onBusy={onBusy} extra={extra} onCreated={(s, still) => onCreated(s.id, still)} />
    case 'word':
      return <NewWord language={language} startTags={startTags} extra={extra} onClose={onClose} onBusy={onBusy} onCreated={onCreated} />
    default: {
      const exhaustive: never = type
      return exhaustive
    }
  }
}

/** The word form needs the language's graphemes for its segments. */
function NewWord({ language, startTags, extra, onClose, onBusy, onCreated }: Omit<FormProps, 'type'>) {
  const api = useApi()
  const graphemes = useAsync(() => api.graphemes.list(language.code), [api, language.code])
  if (graphemes.status === 'loading') return <LoadState />
  return (
    <WordForm
      bare
      word={null}
      language={language}
      startTags={startTags}
      graphemes={graphemes.status === 'ready' ? graphemes.data : []}
      graphemesFailure={graphemes.status === 'error' ? { message: errorMessage(graphemes.error), retry: graphemes.reload } : null}
      editable
      onSaved={() => undefined}
      onClose={onClose}
      onBusy={onBusy}
      extra={extra}
      onCreated={(w, still) => onCreated(w.id, still)}
    />
  )
}
