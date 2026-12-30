import type { WorklistItem } from '@/shared/api'
import { ContentText, Phonetic } from '@/shared/ui/content-text'

/** A sound to record: its phoneme's label, free text in the language's script, and its IPA in brackets when it has one. */
export function SoundName({ sound, lang }: { readonly sound: NonNullable<WorklistItem['sounds']>[number]; readonly lang: string }) {
  const { label, ipa } = sound.phoneme
  return (
    <span>
      <ContentText lang={lang}>{label}</ContentText>
      {ipa ? (
        <>
          {' ['}
          <Phonetic>{ipa}</Phonetic>
          {']'}
        </>
      ) : null}
    </span>
  )
}
