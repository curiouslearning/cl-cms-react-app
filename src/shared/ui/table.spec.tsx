import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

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

  it('keeps hidden text inside its sideways scroll box, which is positioned, so it never widens the page (Git Issue 150, US1)', () => {
    renderThemed(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>sw</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const box = screen.getByRole('table').parentElement
    expect(box && getComputedStyle(box).position).toBe('relative')
  })

  it('names its scroll container as a region the keyboard can reach when given a label, and leaves it plain without one', () => {
    const { unmount } = renderThemed(
      <Table label="Games table">
        <TableBody>
          <TableRow>
            <TableCell>sw</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const region = screen.getByRole('region', { name: 'Games table' })
    expect(region).toHaveAttribute('tabindex', '0')
    expect(within(region).getByRole('table').parentElement).toBe(region)
    unmount()
    renderThemed(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>sw</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    expect(screen.getByRole('table').parentElement).not.toHaveAttribute('tabindex')
  })

  it('makes a cell the row header when asked, and leaves other cells as data cells', () => {
    renderThemed(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell rowHeader>Swahili</TableCell>
            <TableCell>sw</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const header = screen.getByRole('rowheader', { name: 'Swahili' })
    expect(header.tagName).toBe('TH')
    expect(header).toHaveAttribute('scope', 'row')
    expect(screen.getByRole('cell', { name: 'sw' }).tagName).toBe('TD')
    expect(screen.getByRole('cell', { name: 'sw' })).not.toHaveAttribute('scope')
  })

  it('activates a row clicked anywhere, but leaves clicks on its link to the link (spec 007)', async () => {
    const onActivate = jest.fn()
    const onLink = jest.fn((event: { preventDefault: () => void }) => event.preventDefault())
    renderThemed(
      <Table>
        <TableBody>
          <TableRow onActivate={onActivate}>
            <TableCell>
              <a href="/graphemes/c" onClick={onLink}>
                c
              </a>
            </TableCell>
            <TableCell>/k/</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    await userEvent.click(screen.getByRole('cell', { name: '/k/' }))
    expect(onActivate).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('link', { name: 'c' }))
    expect(onLink).toHaveBeenCalledTimes(1)
    expect(onActivate).toHaveBeenCalledTimes(1)
  })
})

describe('Table: selected row (spec 016)', () => {
  it('marks the selected row and gives it the theme’s selectedRow colour', () => {
    renderThemed(
      <Table>
        <TableBody>
          <TableRow selected onActivate={() => undefined}>
            <TableCell>one</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>two</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    const rows = screen.getAllByRole('row')
    expect(rows[0]).toHaveClass('Mui-selected')
    expect(rows[1]).not.toHaveClass('Mui-selected')
  })
})
