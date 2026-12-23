import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import { useState } from 'react'

import type { InventoryItem } from '@/shared/api'

import { gameTitle } from '../model/buildTree'

interface PreviewThumbProps {
  readonly item: InventoryItem
  readonly label: string
  readonly iconUrl: string
  readonly onPreview: (item: InventoryItem) => void
}

const tile = { width: 32, height: 32, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'action.hover' } as const

/** A language pack's icon (or a play glyph) that opens its preview. */
export function PreviewThumb({ item, label, iconUrl, onPreview }: PreviewThumbProps) {
  const [broken, setBroken] = useState(false)
  return (
    <ButtonBase
      title="Preview game"
      aria-label={`Preview ${label} v${item.version} of ${gameTitle(item)}`}
      onClick={() => onPreview(item)}
      sx={{ flexShrink: 0, borderRadius: 2 }}
    >
      {item.hasIcon && !broken ? (
        <Box component="img" src={iconUrl} alt="" onError={() => setBroken(true)} sx={{ ...tile, objectFit: 'cover' }} />
      ) : (
        <Box component="span" sx={{ ...tile, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}>
          <PlayArrowIcon aria-hidden="true" sx={{ fontSize: 16 }} />
        </Box>
      )}
    </ButtonBase>
  )
}
