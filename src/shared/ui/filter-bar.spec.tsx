import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderThemed } from '@/test/style'

import { FilterBar } from './filter-bar'
import { NativeSelect } from './native-select'

function Example() {
  return (
    <FilterBar summary="Showing 8 of 742">
      <NativeSelect compact aria-label="Status" defaultValue="all">
        <option value="all">All statuses</option>
      </NativeSelect>
      <NativeSelect compact aria-label="Kind" defaultValue="all">
        <option value="all">All kinds</option>
      </NativeSelect>
    </FilterBar>
  )
}

describe('FilterBar (spec 015, US3 scenario 4)', () => {
  it('is a group named "Filter" by default, with the label visible', () => {
    renderThemed(<Example />)
    expect(screen.getByRole('group', { name: 'Filter' })).toBeInTheDocument()
    expect(screen.getByText('Filter')).toBeVisible()
  })

  it('takes another name', () => {
    renderThemed(
      <FilterBar label="Filter words">
        <NativeSelect compact aria-label="Kind">
          <option>x</option>
        </NativeSelect>
      </FilterBar>,
    )
    expect(screen.getByRole('group', { name: 'Filter words' })).toBeInTheDocument()
  })

  it('holds its controls, each with its own name, and the summary at the end', () => {
    renderThemed(<Example />)
    const group = screen.getByRole('group', { name: 'Filter' })
    expect(group).toContainElement(screen.getByRole('combobox', { name: 'Status' }))
    expect(group).toContainElement(screen.getByRole('combobox', { name: 'Kind' }))
    const summary = screen.getByText('Showing 8 of 742')
    expect(getComputedStyle(summary).marginLeft).toBe('auto')
    expect(group.lastElementChild).toBe(summary)
  })

  it('keeps the bottom margin by default and lets sx override it', () => {
    const { unmount } = renderThemed(<FilterBar>x</FilterBar>)
    expect(getComputedStyle(screen.getByRole('group')).marginBottom).toBe('calc(1.5 * var(--mui-spacing))')
    unmount()
    renderThemed(<FilterBar sx={{ mb: 0 }}>x</FilterBar>)
    expect(getComputedStyle(screen.getByRole('group')).marginBottom).toBe('0px')
  })

  it('wraps when there is no room', () => {
    renderThemed(<Example />)
    expect(getComputedStyle(screen.getByRole('group')).flexWrap).toBe('wrap')
  })

  it('is reached in order from the keyboard', async () => {
    renderThemed(<Example />)
    await userEvent.tab()
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('combobox', { name: 'Kind' })).toHaveFocus()
  })

  it('has no accessibility violations', async () => {
    const { container } = renderThemed(<Example />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
