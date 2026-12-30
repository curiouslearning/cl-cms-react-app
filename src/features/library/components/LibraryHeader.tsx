import { LanguageSelector } from '@/features/current-language'
import { RouterLink } from '@/shared/ui/link'
import { PageHeader } from '@/shared/ui/page'
import type { ReactNode } from 'react'

const DESCRIPTION =
  'Everything specific to one language, independent of any game: letters, sounds, phonemes, syllables, words and sentences, each with its audio and where it is used.'

/** The page heading (spec 016, FR-001): the language picker as the eyebrow, the title, the description, the way to the recording worklist (Git Issue 41) and the actions. */
export function LibraryHeader({ actions }: { readonly actions?: ReactNode }) {
  return (
    <PageHeader
      eyebrow={<LanguageSelector />}
      title="Language library"
      description={DESCRIPTION}
      actions={
        <>
          <RouterLink to="/library/worklist">Recording worklist</RouterLink>
          {actions}
        </>
      }
    />
  )
}
