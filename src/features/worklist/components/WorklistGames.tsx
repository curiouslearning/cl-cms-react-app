import type { Language, WorklistGame } from '@/shared/api'
import { Muted } from '@/shared/ui/layout'
import { SectionCard } from '@/shared/ui/section-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

/** What each game switched on in the language still needs (Git Issue 41): recordings, and items to add to the library. */
export function WorklistGames({ games, language }: { readonly games: readonly WorklistGame[]; readonly language: Language }) {
  return (
    <SectionCard title="What each game needs" padding="compact">
      {games.length === 0 ? (
        <Muted>No game is switched on in {language.displayName}.</Muted>
      ) : (
        <>
          <Table label={`What each game needs in ${language.displayName}`}>
            <TableHeader>
              <TableRow>
                <TableHead>Game</TableHead>
                <TableHead>Still needs</TableHead>
                <TableHead>Items to record</TableHead>
                <TableHead>Items not in the library</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {games.map((game) => (
                <TableRow key={game.appId}>
                  <TableCell rowHeader>{game.title}</TableCell>
                  <GameNeeds game={game} />
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Muted>
            These numbers can differ from the lines “To be created”. Phonemes, and items an app must already use, are counted
            here but have no line. When a text is too long for a game, a line may ask for a new item to replace it, which is
            not counted here.
          </Muted>
        </>
      )}
    </SectionCard>
  )
}

function GameNeeds({ game }: { readonly game: WorklistGame }) {
  if (game.status === 'check-failed') {
    return <TableCell colSpan={3}>{`The check couldn't run: ${game.message ?? 'no reason given'}`}</TableCell>
  }
  if (game.status === 'no-requirements') {
    return (
      <TableCell colSpan={3}>
        <Muted>No requirements list in use, so nothing is checked</Muted>
      </TableCell>
    )
  }
  return (
    <>
      {/* Upper bounds, both: one item can count for two rules. */}
      <TableCell>{game.short === 0 ? 'Nothing more' : `Up to ${String(game.short)} more`}</TableCell>
      <TableCell>{game.toRecord}</TableCell>
      <TableCell>{game.notInLibrary === 0 ? 0 : `Up to ${String(game.notInLibrary)}`}</TableCell>
    </>
  )
}
