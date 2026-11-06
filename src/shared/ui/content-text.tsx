import Box from '@mui/material/Box'
import type { ElementType, ReactNode } from 'react'

export interface ContentTextProps {
  /** The content's language code (BCP 47), so a screen reader and the browser pick the right voice and font. */
  readonly lang: string
  readonly children: ReactNode
  /** The element to render; a `<bdi>` by default. */
  readonly as?: ElementType
}

/**
 * Text that belongs to a language's content (a word, a gloss, a tag, a letter). It carries its own language and takes
 * its direction from its first strong character (`dir="auto"`), isolated from the surrounding text, so an Arabic or
 * Hebrew word inside an English sentence ("Delete word ...?") keeps its order and punctuation. Its line height leaves room
 * for tall scripts.
 */
export function ContentText({ lang, children, as = 'bdi' }: ContentTextProps) {
  return (
    <Box component={as} dir="auto" lang={lang} sx={{ lineHeight: 1.5 }}>
      {children}
    </Box>
  )
}

/** A pronunciation or IPA string: always left to right, tagged as phonetic notation. */
export function Phonetic({ children, as = 'span' }: { readonly children: ReactNode; readonly as?: ElementType }) {
  return (
    <Box component={as} dir="ltr" lang="und-fonipa" sx={{ lineHeight: 1.5 }}>
      {children}
    </Box>
  )
}
