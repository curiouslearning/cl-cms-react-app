import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { TestProviders } from '@/test/providers'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { CacheableControl } from './CacheableControl'

const show = (ui: React.ReactElement) => render(<TestProviders api={createMockApi().api}>{ui}</TestProviders>)

describe('CacheableControl (spec 023, US3)', () => {
  it('gives editors a switch named for the engine, on when cacheable (scenario 1)', async () => {
    const onChange = jest.fn()
    const { container } = show(<CacheableControl engineTitle="Word Garden" value onChange={onChange} />)
    const toggle = screen.getByRole('switch', { name: 'Can be played offline for Word Garden' })
    expect(toggle).toBeChecked()
    expect(screen.getByText('Can be played offline')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('asks for the new value when turned off or on (scenario 2)', async () => {
    const onChange = jest.fn()
    const { rerender } = show(<CacheableControl engineTitle="Word Garden" value onChange={onChange} />)
    await userEvent.click(screen.getByRole('switch'))
    expect(onChange).toHaveBeenLastCalledWith(false)
    rerender(
      <TestProviders api={createMockApi().api}>
        <CacheableControl engineTitle="Word Garden" value={false} onChange={onChange} />
      </TestProviders>,
    )
    expect(screen.getByRole('switch')).not.toBeChecked()
    await userEvent.click(screen.getByRole('switch'))
    expect(onChange).toHaveBeenLastCalledWith(true)
  })

  it('is disabled while a save runs', () => {
    show(<CacheableControl engineTitle="Word Garden" value busy onChange={jest.fn()} />)
    expect(screen.getByRole('switch')).toBeDisabled()
  })

  it('shows contributors a tag instead (scenario 4)', () => {
    const { rerender } = show(<CacheableControl engineTitle="Word Garden" value />)
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.getByText('Can be played offline')).toBeInTheDocument()
    rerender(
      <TestProviders api={createMockApi().api}>
        <CacheableControl engineTitle="Word Garden" value={false} />
      </TestProviders>,
    )
    expect(screen.getByText('Online only')).toBeInTheDocument()
  })
})
