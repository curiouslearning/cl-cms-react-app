import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { createContext, useContext, type MouseEvent, type ReactNode } from 'react'
import { Link } from 'react-router'

import type { ActivityEngine, ActivityLanguage, TierSummary } from '@/shared/api'
import { Muted, Row } from '@/shared/ui/layout'
import { StatusChip } from '@/shared/ui/status-chip'

import { KIND_LABELS, languageName, pickHref, sameNode, tierLabel, type Pick } from '../model/activityLibrary'

/** Called when the person picks a node with a plain click or Enter (not a click that opens a new tab). */
const OnPickContext = createContext<() => void>(() => undefined)

const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** A nested list: indented under its parent, with a guide line. */
function Branch({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <Box component="ul" aria-label={label} sx={{ listStyle: 'none', m: 0, mt: 0.5, pl: 2, borderLeft: 1, borderColor: 'divider' }}>
      {children}
    </Box>
  )
}

/** One node: its link (current when picked), then its chips and version summary. */
function Node({
  to,
  current,
  title,
  summary,
  chips,
  children,
}: {
  readonly to: Pick
  readonly current: Pick
  readonly title: string
  readonly summary: TierSummary
  readonly chips?: ReactNode
  readonly children?: ReactNode
}) {
  const picked = sameNode(to, current)
  const onPick = useContext(OnPickContext)
  return (
    <Box component="li" sx={{ py: 0.5 }}>
      <Row gap={1}>
        <Typography
          component={Link}
          to={pickHref(to)}
          replace
          onClick={(event: MouseEvent) => {
            if (plainClick(event)) onPick()
          }}
          aria-current={picked ? 'true' : undefined}
          variant="body2"
          sx={{
            color: picked ? 'text.primary' : 'primary.main',
            fontWeight: picked ? 700 : 500,
            textDecoration: 'none',
            borderRadius: 1,
            px: 0.5,
            bgcolor: picked ? 'selectedRow' : undefined,
            '&:hover': { textDecoration: 'underline' },
          }}
        >
          {title}
        </Typography>
        {chips}
        <Muted>{tierLabel(summary)}</Muted>
      </Row>
      {children}
    </Box>
  )
}

function Languages({
  languages,
  parent,
  engine,
  book,
  current,
}: {
  readonly languages: readonly ActivityLanguage[]
  readonly parent: string
  readonly engine: string
  readonly book: string | null
  readonly current: Pick
}) {
  if (languages.length === 0) return null
  return (
    <Branch label={`Languages of ${parent}`}>
      {languages.map((language) => (
        <Node
          key={language.langCode}
          to={{ kind: 'language', engine, book, language: language.langCode }}
          current={current}
          title={languageName(language.langCode, language.languageDisplayName)}
          summary={language.lang}
        />
      ))}
    </Branch>
  )
}

const notSetUp = <StatusChip tone="amber">Not set up</StatusChip>

/**
 * The three tiers as nested lists of links (Git Issue #46, research R2): engines, then a book player's books, then
 * each book's or game's languages. A link picks its node (kept in the address); the pick has `aria-current`. `onPick`
 * runs when the person picks one.
 */
export function ActivityTree({
  engines,
  current,
  onPick = () => undefined,
}: {
  readonly engines: readonly ActivityEngine[]
  readonly current: Pick
  readonly onPick?: () => void
}) {
  return (
    <OnPickContext.Provider value={onPick}>
      <Box component="ul" aria-label="Engines" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {engines.map((engine) => (
          <Node
            key={engine.slug}
            to={{ kind: 'engine', engine: engine.slug }}
            current={current}
            title={engine.title}
            summary={engine.engine}
            chips={
              <>
                <StatusChip tone={engine.kind === 'game' ? 'blue' : 'purple'}>{KIND_LABELS[engine.kind]}</StatusChip>
                {engine.initialized ? null : notSetUp}
              </>
            }
          >
            {engine.books.length > 0 ? (
              <Branch label={`Books of ${engine.title}`}>
                {engine.books.map((book) => (
                  <Node
                    key={book.slug}
                    to={{ kind: 'book', engine: engine.slug, book: book.slug }}
                    current={current}
                    title={book.title}
                    summary={book.core}
                    chips={book.initialized ? null : notSetUp}
                  >
                    <Languages languages={book.languages} parent={book.title} engine={engine.slug} book={book.slug} current={current} />
                  </Node>
                ))}
              </Branch>
            ) : null}
            <Languages languages={engine.languages} parent={engine.title} engine={engine.slug} book={null} current={current} />
          </Node>
        ))}
      </Box>
    </OnPickContext.Provider>
  )
}
