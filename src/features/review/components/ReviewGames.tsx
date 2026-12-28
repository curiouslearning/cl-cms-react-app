import { errorMessage, useApi, type ItemKind, type ReviewLanguage } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

const PART: Record<ItemKind, string> = { engine: 'Engine', core: 'Book', lang: 'Language' }

/** The games switched on in a language, with the version of each part (Git Issue 61). */
export function ReviewGames({ language }: { readonly language: ReviewLanguage }) {
  const api = useApi()
  const games = useAsync(() => api.review.games(language.code), [api, language.code])
  return (
    <SectionCard title="Games" padding="compact">
      {games.status === 'loading' ? (
        <LoadState />
      ) : games.status === 'error' ? (
        <LoadFailure message={`Couldn't load the games: ${errorMessage(games.error)}`} onRetry={games.reload} retryLabel="Try again: load the games" />
      ) : games.data.length === 0 ? (
        <Muted>No game is switched on in {language.displayName}.</Muted>
      ) : (
        <Table label={`Games in ${language.displayName}`}>
          <TableHeader>
            <TableRow>
              <TableHead>Game</TableHead>
              <TableHead>Versions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {games.data.map((game) => (
              <TableRow key={game.appKey}>
                <TableCell rowHeader>{game.title}</TableCell>
                <TableCell>{game.packs.map((p) => `${PART[p.kind]} v${String(p.version)}`).join(' · ')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  )
}
