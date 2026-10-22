import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import FormatIndentDecreaseIcon from '@mui/icons-material/FormatIndentDecrease'
import FormatIndentIncreaseIcon from '@mui/icons-material/FormatIndentIncrease'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

import type { Definition } from '@/shared/api'

import { hasFields, indentTarget, outdentTarget, rowName, TYPE_LABELS, type Row } from '../model/definition'

/** What a row's buttons do (research R6). */
export type RowAction = 'select' | 'up' | 'down' | 'indent' | 'outdent' | 'delete' | 'add'

export interface FieldTreeProps {
  readonly definition: Definition
  readonly rows: readonly Row[]
  readonly selected: string
  readonly readOnly?: boolean
  readonly onAction: (row: Row, action: RowAction) => void
  /** Registers each button, so the builder can keep focus on the used one after a move (US1 scenario 4). */
  readonly buttonRef: (rowId: string, action: RowAction) => (element: HTMLElement | null) => void
  /** Shown after a row's label (problem markers, task T018). */
  readonly decorate?: (row: Row) => ReactNode
}

/** Whether new fields can be added under this row (it holds an object or a map). */
const holdsFields = (row: Row) => hasFields(row.node)

function Action({
  label,
  disabled,
  onClick,
  register,
  children,
}: {
  readonly label: string
  readonly disabled: boolean
  readonly onClick: () => void
  readonly register: (element: HTMLElement | null) => void
  readonly children: ReactNode
}) {
  // aria-disabled, not disabled: the button keeps focus after the move that disabled it (research R6).
  return (
    <IconButton size="small" ref={register} aria-label={label} aria-disabled={disabled || undefined} onClick={disabled ? undefined : onClick}>
      {children}
    </IconButton>
  )
}

/**
 * The definition as a list of rows (spec 013, US1 scenarios 1, 3, 4, 6): each row selects its settings, and fields
 * have Move up, Move down, Indent, Outdent and Delete buttons named after the field; buttons that cannot apply are
 * marked disabled. No drag and drop (U5).
 */
export function FieldTree({ definition, rows, selected, readOnly = false, onAction, buttonRef, decorate }: FieldTreeProps) {
  const siblings = new Map<string, number>()
  for (const row of rows) if (row.field) siblings.set(row.field.place.container, (siblings.get(row.field.place.container) ?? 0) + 1)
  return (
    <Box component="ul" aria-label="Schema fields" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
      {rows.map((row) => {
        const isSelected = row.pointer === selected
        const field = row.field
        const count = field ? (siblings.get(field.place.container) ?? 0) : 0
        const name = rowName(row, rows)
        return (
          <Box
            component="li"
            key={row.id}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              pl: row.level * 2.5,
              mt: row.kind === 'definition' ? 2 : 0,
              borderRadius: 1,
              bgcolor: isSelected ? 'action.selected' : 'transparent',
            }}
          >
            <ButtonBase
              ref={buttonRef(row.id, 'select')}
              aria-pressed={isSelected}
              onClick={() => onAction(row, 'select')}
              sx={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left', px: 1, py: 0.75, borderRadius: 1, gap: 1, '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main' } }}
            >
              <Typography component="span" variant="body2" sx={{ fontWeight: row.kind === 'field' || row.kind === 'definition' ? 600 : 400, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {row.label}
              </Typography>
              <Typography component="span" variant="caption" color="textSecondary">
                {row.node.type === 'ref' ? `${TYPE_LABELS.ref}: ${row.node.definition || '(none)'}` : TYPE_LABELS[row.node.type]}
                {field?.value.required ? ', required' : ''}
              </Typography>
              {decorate?.(row)}
            </ButtonBase>
            {readOnly ? null : (
              <Box sx={{ display: 'flex', flexShrink: 0 }}>
                {holdsFields(row) ? (
                  <Action label={`Add field to ${name}`} disabled={false} onClick={() => onAction(row, 'add')} register={buttonRef(row.id, 'add')}>
                    <AddIcon fontSize="inherit" />
                  </Action>
                ) : null}
                {field ? (
                  <>
                    <Action label={`Move ${name} up`} disabled={field.place.index === 0} onClick={() => onAction(row, 'up')} register={buttonRef(row.id, 'up')}>
                      <ArrowUpwardIcon fontSize="inherit" />
                    </Action>
                    <Action label={`Move ${name} down`} disabled={field.place.index >= count - 1} onClick={() => onAction(row, 'down')} register={buttonRef(row.id, 'down')}>
                      <ArrowDownwardIcon fontSize="inherit" />
                    </Action>
                    <Action label={`Indent ${name}`} disabled={indentTarget(definition, field.place) === null} onClick={() => onAction(row, 'indent')} register={buttonRef(row.id, 'indent')}>
                      <FormatIndentIncreaseIcon fontSize="inherit" />
                    </Action>
                    <Action label={`Outdent ${name}`} disabled={outdentTarget(field.place) === null} onClick={() => onAction(row, 'outdent')} register={buttonRef(row.id, 'outdent')}>
                      <FormatIndentDecreaseIcon fontSize="inherit" />
                    </Action>
                    <Action label={`Delete ${name}`} disabled={false} onClick={() => onAction(row, 'delete')} register={buttonRef(row.id, 'delete')}>
                      <DeleteOutlineIcon fontSize="inherit" />
                    </Action>
                  </>
                ) : null}
              </Box>
            )}
          </Box>
        )
      })}
    </Box>
  )
}
