import { useRef } from 'react'
import { useNavigate, useParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { RequireLanguage, useListOnLanguageChange } from '@/features/current-language'
import { errorMessage, isNotFound, useApi, type Grapheme, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { UsedIn } from '@/shared/ui/usage-list'

import { detailPath } from '../model/graphemeRules'
import { GraphemeForm } from './GraphemeForm'
import { GraphemeImage } from './GraphemeImage'
import { SoundsSection } from './SoundsSection'

interface EditorProps {
  readonly grapheme: Grapheme
  readonly language: Language
  readonly editable: boolean
  /** Applies a change to the latest grapheme, so actions that finish in any order don't undo each other (T029). */
  readonly onChange: (update: (current: Grapheme) => Grapheme) => void
}

/** Everything on a saved grapheme's page. */
function GraphemeEditor({ grapheme, language, editable, onChange }: EditorProps) {
  const usedIn = useRef<HTMLHeadingElement>(null)
  const navigate = useNavigate()
  return (
    <>
      <GraphemeForm
        grapheme={grapheme}
        language={language}
        editable={editable}
        onDeleted={() => void navigate('/graphemes')}
        onClose={() => void navigate('/graphemes')}
        closeLabel="Back to graphemes"
        onSaved={(saved) => onChange((g) => ({ ...g, text: saved.text, notes: saved.notes, updatedAt: saved.updatedAt }))}
        onShowUsages={() => usedIn.current?.focus()}
      />
      <GraphemeImage grapheme={grapheme} editable={editable} onChange={onChange} />
      <SoundsSection grapheme={grapheme} editable={editable} onChange={onChange} />
      {/* Spec 013, US7: the contents that use the grapheme or one of its sounds. */}
      <UsedIn of={{ kind: 'grapheme', id: grapheme.id }} headingRef={usedIn} />
    </>
  )
}

function ExistingGrapheme({ id, language, editable }: { readonly id: string; readonly language: Language; readonly editable: boolean }) {
  const api = useApi()
  const result = useAsync(() => api.graphemes.get(id), [api, id])
  if (result.status === 'error' && isNotFound(result.error)) {
    return (
      <Card aria-labelledby="grapheme-missing">
        <CardTitle id="grapheme-missing">Grapheme not found</CardTitle>
        <Muted>There is no grapheme with the id "{id}".</Muted>
        <RouterLink to="/graphemes">Back to graphemes</RouterLink>
      </Card>
    )
  }
  if (result.status !== 'ready') {
    if (result.status === 'error') {
      return <LoadFailure message={`Couldn't load the grapheme: ${errorMessage(result.error)}`} onRetry={result.reload} />
    }
    return <LoadState />
  }
  return <GraphemeEditor grapheme={result.data} language={language} editable={editable} onChange={result.setData} />
}

/** `/graphemes/new` and `/graphemes/:id` (spec 007, US2, US3). */
export function GraphemeDetailPage() {
  const { id } = useParams()
  const user = useCurrentUser()
  const editable = canEdit(user.role)
  const navigate = useNavigate()
  useListOnLanguageChange('/graphemes')
  return (
    <>
      <PageHeader title="Letters & sounds" />
      <RequireLanguage>
        {(language) =>
          id === undefined ? (
            <GraphemeForm
              grapheme={null}
              language={language}
              editable={editable}
              onSaved={() => undefined}
              // Picking another language meanwhile already opened that language's list: stay there (T022).
              onCreated={(created, stillChosen) => {
                if (stillChosen) void navigate(detailPath(created.id), { replace: true })
              }}
              onClose={() => void navigate('/graphemes')}
              closeLabel="Back to graphemes"
            />
          ) : (
            <ExistingGrapheme key={id} id={id} language={language} editable={editable} />
          )
        }
      </RequireLanguage>
    </>
  )
}
