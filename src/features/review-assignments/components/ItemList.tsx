import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'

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

/** Git Issue 62 (US2): an assignment's items with what is left to do; it scrolls by itself, so the item stays in view. */
export function ItemList({ items, lang, current, locked, isWritten, onChoose }: ItemListProps) {
  return (
    <Box component="nav" aria-label="Items" sx={(theme) => ({ ...panelSx, p: 1, maxHeight: '70vh', overflowY: 'auto', [theme.breakpoints.down('md')]: { maxHeight: 220 } })}>
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
        {items.map((item) => (
          <li key={item.assetId}>
            <ButtonBase
              aria-current={item.assetId === current ? 'true' : undefined}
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
