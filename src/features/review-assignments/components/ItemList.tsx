import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'

import type { ReviewAssignmentItem } from '@/shared/api'
import { ContentText } from '@/shared/ui/content-text'
import { panelSx } from '@/shared/ui/panel'

import { itemText } from '../model/assignmentWords'

export interface ItemListProps {
  readonly items: readonly ReviewAssignmentItem[]
  readonly lang: string
  /** The shown item's id. */
  readonly current: string
  /** Its answers are being sent, so no other item is opened. */
  readonly locked: boolean
  /** The item has answers that are not saved. */
  readonly isWritten: (item: ReviewAssignmentItem) => boolean
  /** The same function at each render, as the rows are memoised. */
  readonly onChoose: (assetId: string) => void
}

/**
 * Git Issue 62 (US2): an assignment's items with what is left to do; it scrolls by itself, so the item stays in view. One
 * tab stop, however long it is: the arrow keys, Home and End move in it.
 */
export function ItemList({ items, lang, current, locked, isWritten, onChoose }: ItemListProps) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [current])
  // The tab stop: the shown item, then wherever the keys moved to, until another item is shown.
  const [stop, setStop] = useState({ current, at: current })
  const at = stop.current === current ? stop.at : current
  const focused = useCallback((assetId: string) => setStop({ current, at: assetId }), [current])
  const move = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const rows = [...(list.current?.querySelectorAll('button') ?? [])]
    const here = rows.findIndex((row) => row === document.activeElement)
    const to = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: rows.length - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    rows[to]?.focus()
  }
  return (
    <Box component="nav" aria-label="Items" sx={(theme) => ({ ...panelSx, p: 1, maxHeight: '70vh', overflowY: 'auto', [theme.breakpoints.down('md')]: { maxHeight: 220 } })}>
      <Box component="ol" ref={list} onKeyDown={move} sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
        {items.map((item) => (
          <ItemRow
            key={item.assetId}
            assetId={item.assetId}
            text={item.text}
            lang={lang}
            note={isWritten(item) ? 'Not saved' : itemText(item)}
            current={item.assetId === current}
            tabStop={item.assetId === at}
            locked={locked}
            onChoose={onChoose}
            onFocus={focused}
          />
        ))}
      </Box>
    </Box>
  )
}

/** Memoised, so it takes only plain values and functions that stay the same: each key typed renders the page, not 500 rows. */
const ItemRow = memo(function ItemRow({
  assetId,
  text,
  lang,
  note,
  current,
  tabStop,
  locked,
  onChoose,
  onFocus,
}: {
  readonly assetId: string
  readonly text: string
  readonly lang: string
  /** What is left to do. */
  readonly note: string
  readonly current: boolean
  readonly tabStop: boolean
  readonly locked: boolean
  readonly onChoose: (assetId: string) => void
  readonly onFocus: (assetId: string) => void
}) {
  return (
    <li>
      <ButtonBase
        aria-current={current ? 'true' : undefined}
        tabIndex={tabStop ? 0 : -1}
        aria-disabled={locked || undefined}
        onFocus={() => onFocus(assetId)}
        onClick={() => locked || onChoose(assetId)}
        sx={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 1,
          px: 1.25,
          py: 0.75,
          borderRadius: 1,
          typography: 'body2',
          textAlign: 'start',
          '&[aria-current]': { bgcolor: 'selectedRow', boxShadow: 'inset 3px 0 0 var(--mui-palette-primary-main)' },
        }}
      >
        <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere', fontWeight: 600 }}>
          <ContentText lang={lang}>{text}</ContentText>
        </Box>
        <Box component="span" sx={{ flexShrink: 0, color: 'text.secondary' }}>
          {note}
        </Box>
      </ButtonBase>
    </li>
  )
})
