import Stack from '@mui/material/Stack'

import type { Language, WorklistItem, WorklistToCreate } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ContentText, Phonetic } from '@/shared/ui/content-text'
import { Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { addLabel, upToLabel } from '../model/toCreate'
import { KINDS, libraryPath } from '../model/worklistParams'
import { SoundName } from './SoundName'
import type { MissingRecording } from './UploadRecordingDialog'

export interface WorklistTableProps {
  /** What the library does not have yet, shown before the items. */
  readonly toCreate: readonly WorklistToCreate[]
  readonly items: readonly WorklistItem[]
  /** Uploaded a moment ago, while the list is read again. */
  readonly saved: readonly MissingRecording[]
  readonly language: Language
  /** Opens the form that adds an item of a line; absent for a reader. */
  readonly onAdd?: ((line: WorklistToCreate) => void) | undefined
  /** Opens the upload of one missing recording; absent for a reader. */
  readonly onUpload?: ((recording: MissingRecording) => void) | undefined
}

/**
 * One page of the worklist (Git Issue 41): what is still to be created, marked in words, then each item, what is missing,
 * with its upload, and which games need it.
 */
export function WorklistTable({ toCreate, items, saved, language, onAdd, onUpload }: WorklistTableProps) {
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
        {toCreate.map((line) => (
          <TableRow key={JSON.stringify([line.type, line.tag, line.maxTextLength])}>
            <TableCell rowHeader>
              <Row>
                {upToLabel(line)}
                <Badge>To be created</Badge>
              </Row>
            </TableCell>
            <TableCell>{KINDS[line.type].one}</TableCell>
            <TableCell>
              {onAdd ? (
                <Button variant="outline" size="sm" aria-label={addLabel(line)} onClick={() => onAdd(line)}>
                  Add
                </Button>
              ) : (
                <Muted>Not in the library yet</Muted>
              )}
            </TableCell>
            <TableCell>{line.neededBy.map((game) => game.title).join(', ')}</TableCell>
          </TableRow>
        ))}
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell rowHeader>
              <Row>
                <RouterLink to={libraryPath(item)} underline="hover">
                  <ContentText lang={language.code}>{item.text}</ContentText>
                </RouterLink>
                {item.pendingDraft ? <DraftWaiting /> : null}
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
              <ToRecord item={item} saved={saved} lang={language.code} onUpload={onUpload} />
            </TableCell>
            <TableCell>{item.neededBy.length > 0 ? item.neededBy.map((game) => game.title).join(', ') : <Muted>No game</Muted>}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** A recording sent for the item, or the sound beside it, waits for review in the library. */
function DraftWaiting() {
  return <Badge variant="warning">Draft waiting</Badge>
}

/** The recordings an item lacks: a letter has one for each sound, every other item has one. */
function ToRecord({ item, saved, lang, onUpload }: { readonly item: WorklistItem; readonly lang: string } & Pick<WorklistTableProps, 'saved' | 'onUpload'>) {
  const name = `Upload the recording of the ${KINDS[item.type].one.toLowerCase()} ${item.text}`
  const upload = (sound: MissingRecording['sound']) =>
    saved.some((recording) => recording.item.id === item.id && recording.sound?.id === sound?.id) ? (
      <Muted>Saved</Muted>
    ) : onUpload ? (
      <Button variant="outline" size="sm" aria-label={sound ? `${name}, sound ${sound.phoneme.label}` : name} onClick={() => onUpload({ item, sound })}>
        Upload
      </Button>
    ) : null
  if (item.sounds === null) return upload(null) ?? <Muted>Recording</Muted>
  if (item.sounds.length === 0) return <Muted>No sound yet: add one in the library</Muted>
  return (
    <Stack sx={{ gap: 1 }}>
      {item.sounds.map((sound) => (
        <Row key={sound.id}>
          <SoundName sound={sound} lang={lang} />
          {sound.pendingDraft ? <DraftWaiting /> : null}
          {upload(sound)}
        </Row>
      ))}
    </Stack>
  )
}
