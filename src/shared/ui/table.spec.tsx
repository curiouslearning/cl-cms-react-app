import { screen, within } from '@testing-library/react'

import { renderThemed } from '@/test/style'

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table'

describe('Table (spec 004, T008)', () => {
  it('is a table with column headers and cells, scrolling sideways inside its container', () => {
    renderThemed(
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
    expect(table.tagName).toBe('TABLE')
    expect(table.parentElement && getComputedStyle(table.parentElement).overflowX).toBe('auto')
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Lang code', 'Display name'])
    expect(within(table).getByRole('cell', { name: 'Swahili' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'No more' })).toHaveAttribute('colspan', '2')
  })
})
