import type { LibraryAssetSummary } from '@/shared/api'
import { ContentText, Phonetic } from '@/shared/ui/content-text'

/**
 * A row's second line, "“gloss” · /pronunciation/", whichever the item has. The gloss carries the item's language and
 * direction; the pronunciation is its own left-to-right element, so a right-to-left gloss cannot reorder it.
 */
export function SecondLine({ asset }: { readonly asset: Pick<LibraryAssetSummary, 'gloss' | 'pronunciation' | 'languageCode'> }) {
  return (
    <>
      {asset.gloss ? <ContentText lang={asset.languageCode}>{`“${asset.gloss}”`}</ContentText> : null}
      {asset.gloss && asset.pronunciation ? ' · ' : null}
      {asset.pronunciation ? <Phonetic>{`/${asset.pronunciation}/`}</Phonetic> : null}
    </>
  )
}
