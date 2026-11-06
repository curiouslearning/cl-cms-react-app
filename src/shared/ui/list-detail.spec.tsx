import { screen } from '@testing-library/react'
import { axe } from 'jest-axe'

import { renderThemed } from '@/test/style'

import { ListDetailLayout } from './list-detail'

const example = <ListDetailLayout list={<p>The list</p>} detail={<p>Pick an item.</p>} detailLabel="Asset detail" />

describe('ListDetailLayout (spec 015, US3 scenario 5)', () => {
  it('shows the detail panel as a complementary landmark with the given name', () => {
    renderThemed(example)
    const aside = screen.getByRole('complementary', { name: 'Asset detail' })
    expect(aside.tagName).toBe('ASIDE')
    expect(aside).toHaveTextContent('Pick an item.')
  })

  it('merges sx last into the outer grid', () => {
    renderThemed(<ListDetailLayout list={<p>l</p>} detail={<p>d</p>} detailLabel="X" sx={{ gap: 4 }} />)
    expect(getComputedStyle(screen.getByRole('complementary').parentElement as HTMLElement).gap).toBe('calc(4 * var(--mui-spacing))')
  })

  it('is keyboard-scrollable: jest-axe finds no scrollable-region-focusable violation with overflowing content', async () => {
    // jsdom has no layout: report the panel as taller than it is so axe sees a scrollable region.
    const scrollHeight = jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1000)
    const clientHeight = jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100)
    try {
      const { container } = renderThemed(
        <ListDetailLayout list={<p>The list</p>} detail={<p>Long, not focusable content</p>} detailLabel="Asset detail" />,
      )
      expect(screen.getByRole('complementary')).toHaveAttribute('tabindex', '0')
      expect(await axe(container, { rules: { 'scrollable-region-focusable': { enabled: true } } })).toHaveNoViolations()
    } finally {
      scrollHeight.mockRestore()
      clientHeight.mockRestore()
    }
  })

  it('puts the list before the panel in reading and focus order', () => {
    renderThemed(example)
    const list = screen.getByText('The list')
    const aside = screen.getByRole('complementary')
    expect(list.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('lays the list and the panel side by side, the panel sticky and card-shaped', () => {
    renderThemed(example)
    const aside = screen.getByRole('complementary')
    const grid = aside.parentElement as HTMLElement
    expect(getComputedStyle(grid).display).toBe('grid')
    expect(getComputedStyle(grid).gridTemplateColumns).toBe('minmax(0, 3fr) minmax(320px, 1fr)')
    const style = getComputedStyle(aside)
    expect(style.position).toBe('sticky')
    expect(style.borderRadius).toBe('12px')
  })

  it('stacks them below the lg breakpoint (the rule is in the emitted CSS)', () => {
    renderThemed(example)
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText)
      .join('\n')
    expect(css).toMatch(/@media[^{]*max-width:\s*1199\.95px[^{]*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/)
  })

  it('has no accessibility violations', async () => {
    const { container } = renderThemed(example)
    expect(await axe(container)).toHaveNoViolations()
  })
})
