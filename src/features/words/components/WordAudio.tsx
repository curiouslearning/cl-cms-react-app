import { useState } from 'react'

import { useApi, type Word } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { MediaFile } from '@/shared/ui/media-file'
import { useToast } from '@/shared/ui/toast-context'

export interface WordAudioProps {
  readonly word: Word
  readonly editable: boolean
  readonly onChange: (word: Word) => void
}

/**
 * A word's recording (spec 007, US4): play, upload, replace, remove. After a change the word is read again (the
 * contract leaves the upload's answer open, research R5); the address carries its `updatedAt` and a counter so the
 * browser doesn't play a cached copy.
 */
export function WordAudio({ word, editable, onChange }: WordAudioProps) {
  const api = useApi()
  const toast = useToast()
  const [revision, setRevision] = useState(0)

  const changed = async (message: string) => {
    setRevision((r) => r + 1)
    onChange(await api.words.get(word.id))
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
          await api.words.uploadAudio(word.id, file)
          await changed('Audio saved')
        }}
        onRemove={async () => {
          await api.words.removeAudio(word.id)
          await changed('Audio removed')
        }}
      />
    </Card>
  )
}
