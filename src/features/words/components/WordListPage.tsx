import { Link, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { RequireLanguage } from '@/features/current-language'
import { errorMessage, useApi, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { wordPreview } from '../model/segments'
import { wordPath } from '../model/wordRules'

function WordList({ language }: { readonly language: Language }) {
  const api = useApi()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const result = useAsync(() => api.words.list(language.code), [api, language.code])
  const editor = canEdit(user.role)

  return (
    <Card aria-labelledby="words-title">
      <CardTitle id="words-title">Words of {language.displayName}</CardTitle>
      {editor ? (
        <Row>
          <Button asChild>
            <Link to="/words/new">New word</Link>
          </Button>
        </Row>
      ) : (
        <Muted>Contributors have read-only access to words.</Muted>
      )}
      {result.status === 'ready' ? (
        result.data.length === 0 ? (
          <Muted>
            No words in {language.displayName} yet{editor ? ' — add one with "New word".' : '.'}
          </Muted>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Word</TableHead>
                <TableHead>Segments</TableHead>
                <TableHead>Audio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.data.map((w) => (
                <TableRow key={w.id} onActivate={() => void navigate(wordPath(w.id))}>
                  <TableCell>
                    <RouterLink to={wordPath(w.id)} underline="hover">
                      {w.text}
                    </RouterLink>
                  </TableCell>
                  <TableCell>{w.segments.length ? wordPreview(w) : <Muted>none</Muted>}</TableCell>
                  <TableCell>{w.hasAudio ? 'yes' : <Muted>no</Muted>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      ) : (
        <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
      )}
    </Card>
  )
}

/** `/words`: the chosen language's words (spec 007, US4). */
export function WordListPage() {
  return (
    <>
      <PageHeader title="Words" />
      <RequireLanguage>{(language) => <WordList language={language} />}</RequireLanguage>
    </>
  )
}
