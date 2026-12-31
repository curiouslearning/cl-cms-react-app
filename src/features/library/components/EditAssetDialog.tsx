import { useState, type ReactNode } from 'react'

import { GraphemeForm, GraphemeImage, SoundsSection } from '@/features/graphemes'
import { WordForm } from '@/features/words'
import { ApiError, errorMessage, isNotFound, useApi, type AssetType, type Language } from '@/shared/api'
import { useAsync, type AsyncResult } from '@/shared/hooks/useAsync'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'

import { nounOf } from '../model/assetTypes'
import { AssetDialog } from './AssetDialog'
import { PhonemeForm } from './PhonemeForm'
import { SentenceForm } from './SentenceForm'
import { SyllableForm } from './SyllableForm'

export interface EditAssetDialogProps {
  readonly type: AssetType
  readonly id: string
  readonly language: Language
  readonly onClose: () => void
  /** Something was saved: the row and the panel are stale. */
  readonly onChanged: () => void
}

/**
 * "Edit" (spec 016, FR-023): the type's form in a dialog, loaded fresh. A letter also shows its image and its sounds with
 * their audio, as the former Graphemes page did, and stays open after saving because those are saved on their own;
 * the other types close once saved. While the form saves, the dialog does not close (Git Issue 200).
 */
export function EditAssetDialog({ type, id, language, onClose, onChanged }: EditAssetDialogProps) {
  const noun = nounOf(type).toLowerCase()
  const [busy, setBusy] = useState(false)
  return (
    <AssetDialog title={`Edit ${noun}`} description={`Change this ${noun} of ${language.displayName}.`} onClose={onClose} busy={busy}>
      <Editor type={type} id={id} language={language} onClose={onClose} onChanged={onChanged} onBusy={setBusy} />
    </AssetDialog>
  )
}

function Loading<T>({ result, what, children }: { readonly result: AsyncResult<T>; readonly what: string; readonly children: (data: T) => ReactNode }) {
  if (result.status === 'loading') return <LoadState />
  if (result.status === 'error') {
    if (isNotFound(result.error)) return <Muted>This {what} no longer exists.</Muted>
    return <LoadFailure message={`Couldn't load the ${what}: ${errorMessage(result.error)}`} onRetry={result.reload} />
  }
  return <>{children(result.data)}</>
}

function Editor({ type, id, language, onClose, onChanged, onBusy }: EditAssetDialogProps & Pick<Part, 'onBusy'>) {
  const saved = () => {
    onChanged()
    onClose()
  }
  switch (type) {
    case 'grapheme':
      return <EditGrapheme id={id} language={language} onClose={onClose} onBusy={onBusy} onChanged={onChanged} />
    case 'phoneme':
      return <EditPhoneme id={id} language={language} onClose={onClose} onBusy={onBusy} onSaved={saved} />
    case 'syllable':
      return <EditSyllable id={id} language={language} onClose={onClose} onBusy={onBusy} onSaved={saved} />
    case 'word':
      return <EditWord id={id} language={language} onClose={onClose} onBusy={onBusy} onSaved={saved} />
    case 'sentence':
      return <EditSentence id={id} language={language} onClose={onClose} onBusy={onBusy} onSaved={saved} />
    default: {
      const exhaustive: never = type
      return exhaustive
    }
  }
}

interface Part {
  readonly id: string
  readonly language: Language
  readonly onClose: () => void
  /** A save started or ended. */
  readonly onBusy: (busy: boolean) => void
}

function EditGrapheme({ id, language, onClose, onBusy, onChanged }: Part & { readonly onChanged: () => void }) {
  const api = useApi()
  const grapheme = useAsync(() => api.graphemes.get(id), [api, id])
  return (
    <Loading result={grapheme} what="letter">
      {(g) => (
        <>
          <GraphemeForm
            bare
            grapheme={g}
            language={language}
            editable
            allowDelete={false}
            onClose={onClose}
            onBusy={onBusy}
            onSaved={(next) => {
              grapheme.setData((current) => ({ ...current, text: next.text, notes: next.notes, updatedAt: next.updatedAt }))
              onChanged()
            }}
          />
          <GraphemeImage
            grapheme={g}
            editable
            onChange={(update) => {
              grapheme.setData(update)
              onChanged()
            }}
          />
          <SoundsSection
            grapheme={g}
            editable
            onChange={(update) => {
              grapheme.setData(update)
              onChanged()
            }}
          />
        </>
      )}
    </Loading>
  )
}

function EditPhoneme({ id, language, onClose, onBusy, onSaved }: Part & { readonly onSaved: () => void }) {
  const api = useApi()
  const phoneme = useAsync(async () => {
    const found = (await api.phonemes.list(language.code)).find((p) => p.id === id)
    if (!found) throw new ApiError('Phoneme not found', 404)
    return found
  }, [api, id, language.code])
  return (
    <Loading result={phoneme} what="phoneme">
      {(p) => <PhonemeForm phoneme={p} language={language} editable onClose={onClose} onBusy={onBusy} onSaved={onSaved} />}
    </Loading>
  )
}

function EditSyllable({ id, language, onClose, onBusy, onSaved }: Part & { readonly onSaved: () => void }) {
  const api = useApi()
  const syllable = useAsync(() => api.syllables.get(id), [api, id])
  return (
    <Loading result={syllable} what="syllable">
      {(s) => <SyllableForm syllable={s} language={language} editable onClose={onClose} onBusy={onBusy} onSaved={onSaved} />}
    </Loading>
  )
}

function EditSentence({ id, language, onClose, onBusy, onSaved }: Part & { readonly onSaved: () => void }) {
  const api = useApi()
  const sentence = useAsync(() => api.sentences.get(id), [api, id])
  return (
    <Loading result={sentence} what="sentence">
      {(s) => <SentenceForm sentence={s} language={language} editable onClose={onClose} onBusy={onBusy} onSaved={onSaved} />}
    </Loading>
  )
}

function EditWord({ id, language, onClose, onBusy, onSaved }: Part & { readonly onSaved: () => void }) {
  const api = useApi()
  const word = useAsync(() => api.words.get(id), [api, id])
  // Loaded apart, so a word whose language's graphemes fail to load can still be edited (T026).
  const graphemes = useAsync(() => api.graphemes.list(language.code), [api, language.code])
  return (
    <Loading result={word} what="word">
      {(w) =>
        graphemes.status === 'loading' ? (
          <LoadState />
        ) : (
          <WordForm
            bare
            word={w}
            language={language}
            graphemes={graphemes.status === 'ready' ? graphemes.data : []}
            graphemesFailure={graphemes.status === 'error' ? { message: errorMessage(graphemes.error), retry: graphemes.reload } : null}
            editable
            allowDelete={false}
            onClose={onClose}
            onBusy={onBusy}
            onSaved={onSaved}
          />
        )
      }
    </Loading>
  )
}
