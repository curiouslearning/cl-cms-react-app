import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'

import type { Definition } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'

import {
  addField,
  deleteField,
  indentField,
  moveField,
  outdentField,
  ROOT,
  rowName,
  rowsOf,
  type FieldPlace,
  type Row,
} from '../model/definition'
import { DefinitionsPanel } from './DefinitionsPanel'
import { FieldTree, type RowAction } from './FieldTree'
import { NodeEditor } from './NodeEditor'
import { RowSettings } from './RowSettings'

export interface SchemaBuilderProps {
  readonly definition: Definition
  readonly onChange: (definition: Definition) => void
  /** Shows the tree without editing buttons (the versions pages, task T025). */
  readonly readOnly?: boolean
  /** Markers after a row's label (problems, task T018). */
  readonly decorate?: (row: Row) => ReactNode
  /** Shown with the selected row's settings (its problems, task T018). */
  readonly rowDetails?: (row: Row) => ReactNode
  /** Lets the page select a row from outside (a problem in the summary, task T018). */
  readonly ref?: Ref<SchemaBuilderHandle>
}

export interface SchemaBuilderHandle {
  /** Selects the row at `pointer` and moves focus to it. */
  readonly select: (pointer: string) => void
}

/** The row at a field place (after an edit), by pointer. */
const fieldRow = (rows: readonly Row[], place: FieldPlace) =>
  rows.find((r) => r.field && r.field.place.container === place.container && r.field.place.index === place.index)

/**
 * The definition tree and the selected row's settings (spec 013, US1). Every edit goes through the pure model
 * (`model/definition`) and is reported with `onChange`; after a move, focus stays on the button that was used, on the
 * moved row (U5, research R6).
 */
export function SchemaBuilder({ definition, onChange, readOnly = false, decorate, rowDetails, ref }: SchemaBuilderProps) {
  const id = useId()
  const rows = rowsOf(definition)
  const [selected, setSelected] = useState(ROOT)
  const buttons = useRef(new Map<string, HTMLElement>())
  /** The button to focus after the next render (research R6). */
  const pendingFocus = useRef<{ readonly rowId: string; readonly action: RowAction } | null>(null)
  const setFocusRequest = (request: { readonly rowId: string; readonly action: RowAction }) => {
    pendingFocus.current = request
  }

  const selectedRow = rows.find((r) => r.pointer === selected) ?? rows[0]

  useEffect(() => {
    const request = pendingFocus.current
    if (!request) return
    pendingFocus.current = null
    const element = buttons.current.get(`${request.rowId}:${request.action}`) ?? buttons.current.get(`${request.rowId}:select`)
    element?.focus()
  })

  /** Selects a row of `within` (the current definition, or the one an edit just produced) and focuses it. */
  const select = (pointer: string, within: Definition = definition) => {
    setSelected(pointer)
    const row = rowsOf(within).find((r) => r.pointer === pointer)
    if (row) setFocusRequest({ rowId: row.id, action: 'select' })
  }

  useImperativeHandle(ref, () => ({ select: (pointer: string) => select(pointer) }))

  const buttonRef = (rowId: string, action: RowAction) => (element: HTMLElement | null) => {
    const key = `${rowId}:${action}`
    if (element) buttons.current.set(key, element)
    else buttons.current.delete(key)
  }

  /** Applies a field move and keeps the moved row selected, with focus on the used button. */
  const moved = (row: Row, action: RowAction, result: { definition: Definition; place: FieldPlace }) => {
    onChange(result.definition)
    const next = fieldRow(rowsOf(result.definition), result.place)
    if (next) setSelected(next.pointer)
    setFocusRequest({ rowId: row.id, action })
  }

  const act = (row: Row, action: RowAction) => {
    const place = row.field?.place
    switch (action) {
      case 'select':
        setSelected(row.pointer)
        return
      case 'add': {
        const result = addField(definition, row.pointer)
        onChange(result.definition)
        const next = fieldRow(rowsOf(result.definition), result.place)
        if (next) {
          setSelected(next.pointer)
          setFocusRequest({ rowId: next.id, action: 'select' })
        }
        return
      }
      case 'up':
      case 'down':
        if (place) moved(row, action, moveField(definition, place, action === 'up' ? -1 : 1))
        return
      case 'indent':
        if (place) moved(row, action, indentField(definition, place))
        return
      case 'outdent':
        if (place) moved(row, action, outdentField(definition, place))
        return
      case 'delete': {
        if (!place) return
        onChange(deleteField(definition, place))
        // The selection moves to the parent (edge case), and so does focus.
        const parent = rows.find((r) => r.pointer === place.container)
        if (selected === row.pointer || selected.startsWith(`${row.pointer}/`)) setSelected(place.container)
        if (parent) setFocusRequest({ rowId: parent.id, action: 'select' })
        return
      }
      default: {
        const unknown: never = action
        return unknown
      }
    }
  }

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' }}>
      <Card aria-labelledby={`${id}-tree`}>
        <CardTitle id={`${id}-tree`}>Fields</CardTitle>
        <FieldTree definition={definition} rows={rows} selected={selectedRow?.pointer ?? ROOT} readOnly={readOnly} onAction={act} buttonRef={buttonRef} {...(decorate ? { decorate } : {})} />
      </Card>
      {selectedRow ? (
        <Card aria-labelledby={`${id}-settings`}>
          <CardTitle id={`${id}-settings`}>Settings of {rowName(selectedRow, rows)}</CardTitle>
          <Typography variant="caption" color="textSecondary" component="p" sx={{ m: 0, overflowWrap: 'anywhere' }}>
            {selectedRow.pointer}
          </Typography>
          {rowDetails?.(selectedRow)}
          <RowSettings definition={definition} row={selectedRow} readOnly={readOnly} onChange={onChange}>
            {readOnly ? null : <NodeEditor definition={definition} row={selectedRow} onChange={onChange} />}
          </RowSettings>
          {readOnly ? <Muted>Read only.</Muted> : null}
        </Card>
      ) : null}
      {readOnly ? null : (
        <Box sx={{ gridColumn: '1 / -1' }}>
          <DefinitionsPanel
            definition={definition}
            onSelect={(pointer) => select(pointer)}
            onChange={(next, pointer) => {
              onChange(next)
              if (pointer !== undefined) select(pointer, next)
              else if (!rowsOf(next).some((r) => r.pointer === selected)) setSelected(ROOT)
            }}
          />
        </Box>
      )}
    </Box>
  )
}
