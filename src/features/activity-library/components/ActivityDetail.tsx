import { Muted } from '@/shared/ui/layout'

import type { Pick } from '../model/activityLibrary'
import { BookDetail } from './BookDetail'
import { EngineDetail } from './EngineDetail'
import { LanguageDetail } from './LanguageDetail'

/** The detail panel's content for the pick (Git Issue #46): an engine, a book or a language tier. */
export function ActivityDetail({ pick }: { readonly pick: Pick }) {
  switch (pick.kind) {
    case 'none':
      return <Muted>Pick a game, a book or a language to see its details.</Muted>
    case 'engine':
      // Keyed, so a newly picked engine starts from its loading state.
      return <EngineDetail key={pick.engine} engineSlug={pick.engine} />
    case 'book':
      return <BookDetail key={`${pick.engine}/${pick.book}`} engineSlug={pick.engine} bookSlug={pick.book} />
    case 'language':
      return (
        <LanguageDetail
          key={`${pick.engine}/${pick.book ?? ''}/${pick.language}`}
          engineSlug={pick.engine}
          bookSlug={pick.book}
          langCode={pick.language}
        />
      )
    default: {
      const exhaustive: never = pick
      return exhaustive
    }
  }
}
