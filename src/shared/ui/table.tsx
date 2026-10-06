import MuiTable from '@mui/material/Table'
import MuiTableBody from '@mui/material/TableBody'
import MuiTableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import MuiTableHead from '@mui/material/TableHead'
import MuiTableRow from '@mui/material/TableRow'
import type { ReactNode } from 'react'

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

function TableRow({ children }: { readonly children: ReactNode }) {
  return <MuiTableRow hover>{children}</MuiTableRow>
}

interface CellProps {
  readonly children?: ReactNode
  readonly className?: string | undefined
  readonly colSpan?: number | undefined
}

/** A header cell (`<th>`), inside `TableHeader`. */
function TableHead({ children, className }: CellProps) {
  return (
    <MuiTableCell className={className} sx={{ color: 'text.secondary', fontWeight: 500, whiteSpace: 'nowrap' }}>
      {children}
    </MuiTableCell>
  )
}

function TableCell({ children, className, colSpan }: CellProps) {
  return (
    <MuiTableCell className={className} colSpan={colSpan}>
      {children}
    </MuiTableCell>
  )
}

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow }
