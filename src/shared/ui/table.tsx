import MuiTable from '@mui/material/Table'
import MuiTableBody from '@mui/material/TableBody'
import MuiTableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import MuiTableHead from '@mui/material/TableHead'
import MuiTableRow from '@mui/material/TableRow'
import type { MouseEvent, ReactNode } from 'react'

/**
 * Data tables on MUI `Table` (spec 004). The names follow the former primitives: `TableHeader` is the `<thead>`,
 * `TableHead` a header cell. Wide tables scroll inside their container.
 */
function Table({ children }: { readonly children: ReactNode }) {
  return (
    <TableContainer>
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
}

function TableRow({ children, onActivate }: RowProps) {
  if (!onActivate) return <MuiTableRow hover>{children}</MuiTableRow>
  const click = (event: MouseEvent<HTMLTableRowElement>) => {
    if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, label')) return
    onActivate()
  }
  return (
    <MuiTableRow hover onClick={click} sx={{ cursor: 'pointer' }}>
      {children}
    </MuiTableRow>
  )
}

interface CellProps {
  readonly children?: ReactNode
  readonly colSpan?: number | undefined
}

/** A header cell (`<th>`), inside `TableHeader`. */
function TableHead({ children }: Pick<CellProps, 'children'>) {
  return (
    <MuiTableCell sx={{ color: 'text.secondary', fontWeight: 500, whiteSpace: 'nowrap' }}>
      {children}
    </MuiTableCell>
  )
}

function TableCell({ children, colSpan }: CellProps) {
  return (
    <MuiTableCell colSpan={colSpan}>
      {children}
    </MuiTableCell>
  )
}

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow }
