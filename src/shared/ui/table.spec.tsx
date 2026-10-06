import { render, screen, within } from '@testing-library/react'

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table'

describe('Table (spec 004, T008)', () => {
  it('is an MUI table with column headers and cells, scrolling inside its container', () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Lang code</TableHead>
            <TableHead>Display name</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>sw</TableCell>
            <TableCell>Swahili</TableCell>
          </TableRow>
          <TableRow>
            <TableCell colSpan={2}>No more</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const table = screen.getByRole('table')
    expect(table).toHaveClass('MuiTable-root')
    expect(table.parentElement).toHaveClass('MuiTableContainer-root')
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Lang code', 'Display name'])
    expect(within(table).getByRole('cell', { name: 'Swahili' })).toHaveClass('MuiTableCell-body')
    expect(within(table).getByRole('cell', { name: 'No more' })).toHaveAttribute('colspan', '2')
  })
})
