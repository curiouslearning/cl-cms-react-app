import Box from '@mui/material/Box'
import { useId, useState } from 'react'

import type { AvailableGame } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { Muted } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { SectionCard } from '@/shared/ui/section-card'

/**
 * "Add a game" for editors (Git Issue 123, US4): the games with a language pack in the language that the manifest does
 * not list, by default title. The chosen one is added at the end, pinned to the newest ready version of each part.
 */
export function AddGame({
  available,
  language,
  busy,
  onAdd,
}: {
  readonly available: readonly AvailableGame[]
  readonly language: string
  readonly busy: boolean
  readonly onAdd: (game: AvailableGame) => void
}) {
  const id = useId()
  const [chosen, setChosen] = useState<string | null>(null)
  const game = available.find((g) => g.appKey === chosen) ?? available[0]
  return (
    <SectionCard title="Add a game">
      {game === undefined ? (
        <Muted>Every game with a language pack in {language} is already in this manifest.</Muted>
      ) : (
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Muted>It is added at the end, pinned to the newest ready version of each part.</Muted>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
            <Box sx={{ display: 'grid', gap: 0.5, minWidth: 240 }}>
              <Label htmlFor={id}>Game to add</Label>
              <NativeSelect id={id} value={game.appKey} onChange={(event) => setChosen(event.target.value)}>
                {available.map((g) => (
                  <option key={g.appKey} value={g.appKey}>{`${g.defaultTitle} (${g.appKey})`}</option>
                ))}
              </NativeSelect>
            </Box>
            <Button aria-disabled={busy || undefined} onClick={() => (busy ? undefined : onAdd(game))}>
              Add game
            </Button>
          </Box>
        </Box>
      )}
    </SectionCard>
  )
}
