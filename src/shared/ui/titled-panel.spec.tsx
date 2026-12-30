import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import { createRef } from 'react'

import { renderThemed } from '@/test/style'

import { TitledPanel } from './titled-panel'

describe('TitledPanel (Git Issue 62)', () => {
  it('is a region named by its level-2 title, with the chip, the details and the actions beside it', async () => {
    const { container } = renderThemed(
      <TitledPanel title="Arm A" chip="Closed" details="Changed today" actions={<button type="button">Edit</button>}>
        content
      </TitledPanel>,
    )
    const region = within(screen.getByRole('region', { name: 'Arm A' }))
    expect(region.getByRole('heading', { level: 2, name: 'Arm A' })).toBeInTheDocument()
    for (const text of ['Closed', 'Changed today', 'content']) expect(region.getByText(text)).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('lets a page focus its title, which is no tab stop', () => {
    const ref = createRef<HTMLHeadingElement>()
    renderThemed(
      <TitledPanel title="Arm A" headingRef={ref}>
        content
      </TitledPanel>,
    )
    ref.current?.focus()
    const heading = screen.getByRole('heading', { level: 2, name: 'Arm A' })
    expect(heading).toHaveFocus()
    expect(heading).toHaveAttribute('tabindex', '-1')
  })
})
