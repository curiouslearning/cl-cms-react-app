import Stack from '@mui/material/Stack'

import type { Language, WorklistItem } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { ContentText, Phonetic } from '@/shared/ui/content-text'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { KINDS, libraryPath } from '../model/worklistParams'

/** One page of the worklist (Git Issue 41): the item, what is missing and which games need it. */
export function WorklistTable({ items, language }: { readonly items: readonly WorklistItem[]; readonly language: Language }) {
  return (
    <Table label={`Items to record in ${language.displayName}`}>
      <TableHeader>
        <TableRow>
          <TableHead>Item</TableHead>
          <TableHead>Kind</TableHead>
          <TableHead>To record</TableHead>
          <TableHead>Needed by</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell rowHeader>
              <Row>
                <RouterLink to={libraryPath(item)} underline="hover">
                  <ContentText lang={language.code}>{item.text}</ContentText>
                </RouterLink>
                {item.pendingMediaDrafts > 0 ? <Badge variant="warning">Draft waiting</Badge> : null}
              </Row>
              {item.gloss ? <Muted>{item.gloss}</Muted> : null}
              {item.pronunciation ? (
                <Muted>
                  <Phonetic>{item.pronunciation}</Phonetic>
                </Muted>
              ) : null}
            </TableCell>
            <TableCell>{KINDS[item.type].one}</TableCell>
            <TableCell>
              <ToRecord item={item} />
            </TableCell>
            <TableCell>{item.neededBy.length > 0 ? item.neededBy.map((game) => game.title).join(', ') : <Muted>No game</Muted>}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** The recordings an item lacks: a letter has one for each sound, every other item has one. */
function ToRecord({ item }: { readonly item: WorklistItem }) {
  if (item.sounds === null) return <Muted>Recording</Muted>
  if (item.sounds.length === 0) return <Muted>No sound yet: add one in the library</Muted>
  return (
    <Stack sx={{ gap: 1 }}>
      {item.sounds.map((sound) => (
        <Row key={sound.id}>
          <Phonetic>{sound.phoneme.label}</Phonetic>
        </Row>
      ))}
    </Stack>
  )
}
