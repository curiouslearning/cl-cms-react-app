import { useState } from 'react'

import { useApi, type Word } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { MediaFile } from '@/shared/ui/media-file'
import { useToast } from '@/shared/ui/toast-context'

export interface WordAudioProps {
  readonly word: Word
  readonly editable: boolean
  /** Applies a change to the latest word (T029). */
  readonly onChange: (update: (current: Word) => Word) => void
}

/**
 * A word's recording (spec 007, US4): play, upload, replace, remove. The upload answers the word (research R5), which
 * replaces the loaded one; the address carries its `updatedAt` and a counter so the browser doesn't play a cached
 * copy.
 */
export function WordAudio({ word, editable, onChange }: WordAudioProps) {
  const api = useApi()
  const toast = useToast()
  const [revision, setRevision] = useState(0)

  /** Only the audio fields change: a rename saved meanwhile stays (T029). */
  const changed = (hasAudio: boolean, updatedAt: string | null, message: string) => {
    setRevision((r) => r + 1)
    onChange((w) => ({ ...w, hasAudio, updatedAt: updatedAt ?? w.updatedAt }))
    toast.show(message)
  }

  return (
    <Card aria-labelledby="word-audio-title">
      <CardTitle id="word-audio-title">Audio</CardTitle>
      <MediaFile
        kind="audio"
        label={`audio of "${word.text}"`}
        url={word.hasAudio ? api.words.audioUrl(word.id, `${word.updatedAt}-${String(revision)}`) : null}
        editable={editable}
        onUpload={async (file) => {
          const saved = await api.words.uploadAudio(word.id, file)
          changed(saved.hasAudio, saved.updatedAt, 'Audio saved')
        }}
        onRemove={async () => {
          await api.words.removeAudio(word.id)
          changed(false, null, 'Audio removed')
        }}
      />
    </Card>
  )
}
