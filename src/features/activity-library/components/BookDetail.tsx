import { useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Code, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'

import { CONTENT_VERSIONS_PATH, requirementsText, requirementVersionsPath } from '../model/activityLibrary'
import { CheckLanguagePicker } from './CheckLanguagePicker'
import { DetailFailure, DetailHeading, Part } from './DetailParts'
import { VersionsTable } from './VersionsTable'

/** A book of a book player: its core versions and its own requirements list (Git Issue #46, US3). */
export function BookDetail({ engineSlug, bookSlug }: { readonly engineSlug: string; readonly bookSlug: string }) {
  const api = useApi()
  // The engine's detail carries each book's versions and list.
  const detail = useAsync(() => api.activityLibrary.engine(engineSlug), [api, engineSlug])
  if (detail.status === 'loading') return <LoadState />
  if (detail.status === 'error') {
    return <DetailFailure error={detail.error} notFound={`“${engineSlug}” isn’t in the activity library.`} onRetry={detail.reload} />
  }
  const engine = detail.data
  const book = engine.books.find((b) => b.slug === bookSlug)
  if (!book) return <Muted>{`“${bookSlug}” isn’t a book of ${engine.title}.`}</Muted>
  return (
    <>
      <DetailHeading title={book.title}>
        <Row gap={1}>
          <Muted>{`A book of ${engine.title}`}</Muted>
          <Code>{book.slug}</Code>
          {book.initialized ? null : <StatusChip tone="amber">Not set up</StatusChip>}
        </Row>
      </DetailHeading>
      <Part title="Requirements">
        <Row gap={1.5}>
          <span>
            {book.requirements === null
              ? 'No list of its own: only the game’s list applies.'
              : `Its own list: ${requirementsText(book.requirements)}. It applies on top of the game’s list.`}
          </span>
          <RouterLink to={requirementVersionsPath(engine.slug, book.slug)}>Requirement versions</RouterLink>
        </Row>
        <Muted>{`The game’s list: ${requirementsText(engine.requirements)}`}</Muted>
      </Part>
      <CheckLanguagePicker engineSlug={engine.slug} bookSlug={book.slug} />
      <Part title="Book versions">
        <VersionsTable versions={book.versions} />
      </Part>
      <Muted>
        Editors change notes and versions on <RouterLink to={CONTENT_VERSIONS_PATH}>Content versions</RouterLink>.
      </Muted>
    </>
  )
}
