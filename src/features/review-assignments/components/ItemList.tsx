import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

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
          <li key={item.assetId}>
            <ButtonBase
              aria-current={item.assetId === current ? 'true' : undefined}
              tabIndex={item.assetId === at ? 0 : -1}
              onFocus={() => setStop({ current, at: item.assetId })}
              aria-disabled={locked || undefined}
              onClick={() => locked || onChoose(item.assetId)}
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
                <ContentText lang={lang}>{item.text}</ContentText>
              </Box>
              <Box component="span" sx={{ flexShrink: 0, color: 'text.secondary' }}>
                {isWritten(item) ? 'Not saved' : itemText(item)}
              </Box>
            </ButtonBase>
          </li>
        ))}
      </Box>
    </Box>
  )
}
