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

import { audioSummary, soundLabels } from '../model/graphemeRules'

const detailPath = (id: string) => `/graphemes/${encodeURIComponent(id)}`

function GraphemeList({ language }: { readonly language: Language }) {
  const api = useApi()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const result = useAsync(() => api.graphemes.list(language.code), [api, language.code])
  const editor = canEdit(user.role)

  return (
    <Card aria-labelledby="graphemes-title">
      <CardTitle id="graphemes-title">Graphemes of {language.displayName}</CardTitle>
      {editor ? (
        <Row>
          <Button asChild>
            <Link to="/graphemes/new">New grapheme</Link>
          </Button>
        </Row>
      ) : (
        <Muted>Contributors have read-only access to graphemes.</Muted>
      )}
      {result.status === 'ready' ? (
        result.data.length === 0 ? (
          <Muted>
            No graphemes in {language.displayName} yet{editor ? ' — add one with "New grapheme".' : '.'}
          </Muted>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grapheme</TableHead>
                <TableHead>Sounds</TableHead>
                <TableHead>Image</TableHead>
                <TableHead>Sounds with audio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.data.map((g) => (
                <TableRow key={g.id} onActivate={() => void navigate(detailPath(g.id))}>
                  <TableCell>
                    <RouterLink to={detailPath(g.id)} underline="hover">
                      {g.text}
                    </RouterLink>
                  </TableCell>
                  <TableCell>{g.sounds.length ? soundLabels(g) : <Muted>none</Muted>}</TableCell>
                  <TableCell>{g.hasImage ? 'yes' : <Muted>no</Muted>}</TableCell>
                  <TableCell>{audioSummary(g.sounds)}</TableCell>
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

/** `/graphemes`: the chosen language's graphemes (spec 007, US2). */
export function GraphemeListPage() {
  return (
    <>
      <PageHeader title="Graphemes" />
      <RequireLanguage>{(language) => <GraphemeList language={language} />}</RequireLanguage>
    </>
  )
}
