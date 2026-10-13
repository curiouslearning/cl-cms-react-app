import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import type { ArrayFieldItemTemplateProps, DescriptionFieldProps, TitleFieldProps } from '@rjsf/utils'
import { useId, useState, type ReactNode } from 'react'

import { itemLabel } from './formSettings'

export interface ItemActions {
  readonly label: string
  readonly canMoveUp: boolean
  readonly canMoveDown: boolean
  readonly onMoveUp: () => void
  readonly onMoveDown: () => void
  readonly onRemove: () => void
}

/** Move up, Move down and Remove for one item, named after it ("Move Level 2 up"). */
export function ItemButtons({ label, canMoveUp, canMoveDown, onMoveUp, onMoveDown, onRemove }: ItemActions) {
  return (
    <Box sx={{ display: 'flex', gap: 0.25, ml: 'auto' }}>
      <IconButton size="small" aria-label={`Move ${label} up`} disabled={!canMoveUp} onClick={onMoveUp}>
        <ArrowUpwardIcon fontSize="small" />
      </IconButton>
      <IconButton size="small" aria-label={`Move ${label} down`} disabled={!canMoveDown} onClick={onMoveDown}>
        <ArrowDownwardIcon fontSize="small" />
      </IconButton>
      <IconButton size="small" aria-label={`Remove ${label}`} color="error" onClick={onRemove}>
        <DeleteOutlineIcon fontSize="small" />
      </IconButton>
    </Box>
  )
}

export interface CollapsibleProps {
  readonly label: string
  readonly open: boolean
  readonly onToggle: () => void
  /** Shown next to the label, e.g. a problem count. */
  readonly status?: ReactNode
  /** The item's buttons, when it can be changed. */
  readonly actions?: ReactNode
  /** Rendered only while open, so a closed item creates no fields (research R19). */
  readonly children: () => ReactNode
}

/** A bordered item with a disclosure button; its content exists only while open. */
export function Collapsible({ label, open, onToggle, status, actions, children }: CollapsibleProps) {
  const id = useId()
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, mb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 0.5, py: 0.25 }}>
        <IconButton
          size="small"
          aria-expanded={open}
          aria-controls={open ? `${id}-body` : undefined}
          aria-label={`${open ? 'Close' : 'Open'} ${label}`}
          onClick={onToggle}
        >
          <ExpandMoreIcon fontSize="small" sx={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </IconButton>
        <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        {status}
        {actions}
      </Box>
      {open ? (
        <Box id={`${id}-body`} sx={{ px: 2, pb: 1.5 }}>
          {children()}
        </Box>
      ) : null}
    </Box>
  )
}

/**
 * rjsf's array item template (research R19): object and array items are collapsible and start closed, so a level's
 * puzzles, stones … only get fields when opened; scalar items stay open. Buttons are named after the item.
 */
export function CollapsibleArrayItem({ children, buttonsProps, index, schema, readonly, disabled, hasToolbar }: ArrayFieldItemTemplateProps) {
  const nested = schema.type === 'object' || schema.type === 'array'
  const [open, setOpen] = useState(!nested)
  const label = itemLabel(schema, index)
  const actions =
    hasToolbar && !readonly && !disabled ? (
      <ItemButtons
        label={label}
        canMoveUp={buttonsProps.hasMoveUp}
        canMoveDown={buttonsProps.hasMoveDown}
        onMoveUp={() => buttonsProps.onMoveUpItem()}
        onMoveDown={() => buttonsProps.onMoveDownItem()}
        onRemove={() => buttonsProps.onRemoveItem()}
      />
    ) : null
  if (!nested) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, mb: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
        {actions}
      </Box>
    )
  }
  return (
    <Collapsible label={label} open={open} onToggle={() => setOpen((o) => !o)} actions={actions}>
      {() => children}
    </Collapsible>
  )
}

/**
 * rjsf's group titles as `h3` (rjsf's MUI theme uses `h5`): the page has `h1` and the card `h2`, and headings must not
 * skip levels (WCAG, `jest-axe`).
 */
export function GroupTitle({ id, title, optionalDataControl }: TitleFieldProps) {
  return (
    <Box id={id} sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, mb: 1, borderBottom: 1, borderColor: 'divider' }}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
        {title}
      </Typography>
      {optionalDataControl}
    </Box>
  )
}

/** Help text from the schema's `description`, as text (rjsf's MUI theme renders it as an `h6` heading). */
export function HelpText({ id, description }: DescriptionFieldProps) {
  if (!description) return null
  return (
    <Typography id={id} component="div" variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
      {description}
    </Typography>
  )
}
