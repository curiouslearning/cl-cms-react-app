import { useRef } from 'react'
import { useNavigate, useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { RequireLanguage, useListOnLanguageChange } from '@/features/current-language'
import { errorMessage, isNotFound, useApi, type Grapheme, type Language, type Word } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { UsedIn } from '@/shared/ui/usage-list'

import { WordAudio } from './WordAudio'
import type { GraphemesFailure } from './SegmentBuilder'
import { wordPath } from '../model/wordRules'
import { WordForm } from './WordForm'

interface EditorProps {
  readonly word: Word | null
  readonly language: Language
  readonly graphemes: readonly Grapheme[]
  readonly editable: boolean
  /** The language's graphemes couldn't be loaded: only the segment builder is disabled, with a retry (T026, T030). */
  readonly graphemesFailure: GraphemesFailure | null
  /** Applies a change to the latest word, so actions that finish in any order don't undo each other (T029). */
  readonly onChange: (update: (current: Word) => Word) => void
}

/** Everything on a word's page. */
function WordEditor({ word, language, graphemes, editable, graphemesFailure, onChange }: EditorProps) {
  const usedIn = useRef<HTMLHeadingElement>(null)
  const navigate = useNavigate()
  return (
    <>
      <WordForm
        word={word}
        language={language}
        graphemes={graphemes}
        editable={editable}
        graphemesFailure={graphemesFailure}
        onSaved={(saved) =>
          onChange((w) => ({ ...w, text: saved.text, gloss: saved.gloss, tags: saved.tags, segments: saved.segments, updatedAt: saved.updatedAt }))
        }
        // Picking another language meanwhile already opened that language's list: stay there (T022).
        onCreated={(created, stillChosen) => {
          if (stillChosen) void navigate(wordPath(created.id), { replace: true })
        }}
        onDeleted={() => void navigate('/words')}
        onClose={() => void navigate('/words')}
        closeLabel="Back to words"
        onShowUsages={() => usedIn.current?.focus()}
      />
      {word ? <WordAudio word={word} editable={editable} onChange={onChange} /> : null}
      {/* Spec 013, US7: the contents that use the word. */}
      {word ? <UsedIn of={{ kind: 'word', id: word.id }} headingRef={usedIn} /> : null}
    </>
  )
}

/** Loads the word (on `/words/:id`) and its language's graphemes, which the segment builder offers. */
function LoadedWord({ id, language, editable }: { readonly id: string | null; readonly language: Language; readonly editable: boolean }) {
  const api = useApi()
  // Loaded apart, so a word whose language's graphemes fail to load can still be shown (T026).
  const word = useAsync(() => (id === null ? Promise.resolve(null) : api.words.get(id)), [api, id])
  const code = word.status === 'ready' ? (word.data?.languageCode ?? language.code) : null
  const graphemes = useAsync(() => (code === null ? Promise.resolve([]) : api.graphemes.list(code)), [api, code])

  if (word.status === 'error' && isNotFound(word.error)) {
    return (
      <Card aria-labelledby="word-missing">
        <CardTitle id="word-missing">Word not found</CardTitle>
        <Muted>There is no word with the id "{id}".</Muted>
        <RouterLink to="/words">Back to words</RouterLink>
      </Card>
    )
  }
  if (word.status === 'error') {
    return <LoadFailure message={`Couldn't load the word: ${errorMessage(word.error)}`} onRetry={word.reload} />
  }
  if (word.status !== 'ready' || graphemes.status === 'loading') return <LoadState />
  return (
    <WordEditor
      word={word.data}
      language={language}
      graphemes={graphemes.status === 'ready' ? graphemes.data : []}
      editable={editable}
      graphemesFailure={
        graphemes.status === 'error' ? { message: errorMessage(graphemes.error), retry: graphemes.reload } : null
      }
      onChange={(update) => word.setData((current) => (current ? update(current) : current))}
    />
  )
}

/** `/words/new` and `/words/:id` (spec 007, US4). */
export function WordDetailPage() {
  const { id } = useParams()
  const user = useCurrentUser()
  const editable = canEdit(user.role)
  useListOnLanguageChange('/words')
  return (
    <>
      <PageHeader title="Words" />
      <RequireLanguage>{(language) => <LoadedWord key={id ?? '__new__'} id={id ?? null} language={language} editable={editable} />}</RequireLanguage>
    </>
  )
}
