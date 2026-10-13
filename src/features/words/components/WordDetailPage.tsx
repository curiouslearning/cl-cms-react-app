import { useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { RequireLanguage, useListOnLanguageChange } from '@/features/current-language'
import { errorMessage, isNotFound, useApi, type Grapheme, type Language, type Word } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { WordAudio } from './WordAudio'
import { WordForm } from './WordForm'

interface EditorProps {
  readonly word: Word | null
  readonly language: Language
  readonly graphemes: readonly Grapheme[]
  readonly editable: boolean
  readonly onChange: (word: Word) => void
}

/** Everything on a word's page. */
function WordEditor({ word, language, graphemes, editable, onChange }: EditorProps) {
  return (
    <>
      <WordForm word={word} language={language} graphemes={graphemes} editable={editable} onSaved={onChange} />
      {word ? <WordAudio word={word} editable={editable} onChange={onChange} /> : null}
    </>
  )
}

/** Loads the word (on `/words/:id`) and its language's graphemes, which the segment builder offers. */
function LoadedWord({ id, language, editable }: { readonly id: string | null; readonly language: Language; readonly editable: boolean }) {
  const api = useApi()
  const result = useAsync(async () => {
    const word = id === null ? null : await api.words.get(id)
    const graphemes = await api.graphemes.list(word?.languageCode ?? language.code)
    return { word, graphemes }
  }, [api, id, language.code])

  if (result.status === 'error' && isNotFound(result.error)) {
    return (
      <Card aria-labelledby="word-missing">
        <CardTitle id="word-missing">Word not found</CardTitle>
        <Muted>There is no word with the id "{id}".</Muted>
        <RouterLink to="/words">Back to words</RouterLink>
      </Card>
    )
  }
  if (result.status !== 'ready') {
    return <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
  }
  return (
    <WordEditor
      word={result.data.word}
      language={language}
      graphemes={result.data.graphemes}
      editable={editable}
      onChange={(word) => result.setData((data) => ({ ...data, word }))}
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
