import { screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { createRef } from 'react'

import { renderThemed } from '@/test/style'

import { SectionCard } from './section-card'

describe('SectionCard (spec 015, US3 scenario 1)', () => {
  it('keeps the bottom margin by default and lets sx override it', () => {
    const { unmount } = renderThemed(<SectionCard title="A">x</SectionCard>)
    expect(getComputedStyle(screen.getByRole('region')).marginBottom).toBe('calc(2 * var(--mui-spacing))')
    unmount()
    renderThemed(<SectionCard title="A" sx={{ mb: 0 }}>x</SectionCard>)
    expect(getComputedStyle(screen.getByRole('region')).marginBottom).toBe('0px')
  })

  it('lets a page focus the title through titleRef and titleTabIndex', () => {
    const ref = createRef<HTMLHeadingElement>()
    renderThemed(<SectionCard title="A" titleRef={ref} titleTabIndex={-1}>x</SectionCard>)
    const heading = screen.getByRole('heading', { level: 2, name: 'A' })
    expect(ref.current).toBe(heading)
    expect(heading).toHaveAttribute('tabindex', '-1')
    ref.current?.focus()
    expect(heading).toHaveFocus()
  })

  it('is a section named by its level-2 title', () => {
    renderThemed(<SectionCard title="Languages">content</SectionCard>)
    const region = screen.getByRole('region', { name: 'Languages' })
    expect(region.tagName).toBe('SECTION')
    expect(screen.getByRole('heading', { level: 2, name: 'Languages' })).toBeInTheDocument()
    expect(region).toHaveTextContent('content')
  })

  it('is an outlined card with the card radius', () => {
    renderThemed(<SectionCard title="Languages">content</SectionCard>)
    expect(getComputedStyle(screen.getByRole('region')).borderRadius).toBe('12px')
  })

  it('shows the action at the end of the header row', () => {
    renderThemed(
      <SectionCard title="Languages" action={<a href="/languages">All languages</a>}>
        content
      </SectionCard>,
    )
    const heading = screen.getByRole('heading', { name: 'Languages' })
    const link = screen.getByRole('link', { name: 'All languages' })
    expect(heading.parentElement).toBe(link.parentElement?.parentElement)
    expect(heading.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('uses the given title id', () => {
    renderThemed(
      <SectionCard title="Languages" titleId="langs">
        content
      </SectionCard>,
    )
    expect(screen.getByRole('heading', { name: 'Languages' })).toHaveAttribute('id', 'langs')
  })

  it.each([
    ['default', '20px'],
    ['compact', '8px'],
  ] as const)('pads the %s card by %s at the bottom', (padding, bottom) => {
    renderThemed(
      <SectionCard title="T" padding={padding}>
        content
      </SectionCard>,
    )
    expect(getComputedStyle(screen.getByRole('region')).paddingBottom).toBe(bottom)
  })

  it('has no accessibility violations, with several cards on a page', async () => {
    const { container } = renderThemed(
      <>
        <SectionCard title="One">a</SectionCard>
        <SectionCard title="Two" action={<a href="/x">More</a>}>
          b
        </SectionCard>
      </>,
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
