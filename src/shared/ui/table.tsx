import MuiTable from '@mui/material/Table'
import MuiTableBody from '@mui/material/TableBody'
import MuiTableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import MuiTableHead from '@mui/material/TableHead'
import MuiTableRow from '@mui/material/TableRow'
import type { Theme } from '@mui/material/styles'
import type { MouseEvent, ReactNode } from 'react'

/**
 * Data tables on MUI `Table` (spec 004). The names follow the former primitives: `TableHeader` is the `<thead>`,
 * `TableHead` a header cell. Wide tables scroll inside their container. With a `label` the container is a region of
 * that name in the tab order, so keyboard users can scroll a table wider than the page sideways (axe
 * `scrollable-region-focusable`) and screen readers announce it. The container is positioned, so hidden text in a cell
 * (placed absolutely, such as an "Actions" header) stays inside it rather than widening the page (Git Issue 150).
 */
function Table({ children, label }: { readonly children: ReactNode; readonly label?: string | undefined }) {
  return (
    <TableContainer sx={{ position: 'relative' }} {...(label === undefined ? {} : { role: 'region', 'aria-label': label, tabIndex: 0 })}>
      <MuiTable size="small">{children}</MuiTable>
    </TableContainer>
  )
}

function TableHeader({ children }: { readonly children: ReactNode }) {
  return <MuiTableHead>{children}</MuiTableHead>
}

function TableBody({ children }: { readonly children: ReactNode }) {
  return <MuiTableBody>{children}</MuiTableBody>
}

interface RowProps {
  readonly children: ReactNode
  /**
   * Makes the whole row a pointer target (spec 007). The row must also hold a link or button with the same action:
   * a row is not focusable, so keyboard and screen-reader users act through that control. Clicks on a link, button or
   * form control inside the row are left to it.
   */
  readonly onActivate?: (() => void) | undefined
  /** The row is the current selection: it takes the theme's `selectedRow` colour (never the only cue: give its control `aria-current`). */
  readonly selected?: boolean | undefined
}

function TableRow({ children, onActivate, selected = false }: RowProps) {
  const look = (theme: Theme) => ({
    '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: theme.vars.palette.selectedRow },
  })
  if (!onActivate) return <MuiTableRow hover selected={selected} sx={look}>{children}</MuiTableRow>
  const click = (event: MouseEvent<HTMLTableRowElement>) => {
    if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, label')) return
    onActivate()
  }
  return (
    <MuiTableRow hover selected={selected} onClick={click} sx={(theme) => ({ cursor: 'pointer', ...look(theme) })}>
      {children}
    </MuiTableRow>
  )
}

interface CellProps {
  readonly children?: ReactNode
  readonly colSpan?: number | undefined
  /** The cell names its row (`<th scope="row">`), so each other cell is announced with it. Absent: a data cell. */
  readonly rowHeader?: boolean | undefined
}

/** A header cell (`<th>`), inside `TableHeader`. */
function TableHead({ children }: Pick<CellProps, 'children'>) {
  return (
    <MuiTableCell sx={{ color: 'text.secondary', fontWeight: 500, whiteSpace: 'nowrap' }}>
      {children}
    </MuiTableCell>
  )
}

function TableCell({ children, colSpan, rowHeader = false }: CellProps) {
  if (rowHeader) {
    return (
      <MuiTableCell component="th" scope="row" colSpan={colSpan}>
        {children}
      </MuiTableCell>
    )
  }
  return (
    <MuiTableCell colSpan={colSpan}>
      {children}
    </MuiTableCell>
  )
}

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow }
