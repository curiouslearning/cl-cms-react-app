import { render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'

import { ContentText, Phonetic } from './content-text'

describe('ContentText (spec 016, T024)', () => {
  it('isolates the text with its language and automatic direction', () => {
    render(
      <p>
        Delete word "<ContentText lang="ar">كتاب</ContentText>"?
      </p>,
    )
    const text = screen.getByText('كتاب')
    expect(text.tagName).toBe('BDI')
    expect(text).toHaveAttribute('dir', 'auto')
    expect(text).toHaveAttribute('lang', 'ar')
  })

  it('renders as another element when asked, and leaves room for tall scripts', () => {
    render(<ContentText lang="hi" as="span">किताब</ContentText>)
    const text = screen.getByText('किताब')
    expect(text.tagName).toBe('SPAN')
    expect(Number.parseFloat(getComputedStyle(text).lineHeight)).toBeGreaterThanOrEqual(1.5)
  })

  it('keeps a pronunciation left to right as phonetic notation', async () => {
    const { container } = render(
      <p>
        <Phonetic>/k i t a b/</Phonetic>
      </p>,
    )
    const ipa = screen.getByText('/k i t a b/')
    expect(ipa).toHaveAttribute('dir', 'ltr')
    expect(ipa).toHaveAttribute('lang', 'und-fonipa')
    expect(await axe(container)).toHaveNoViolations()
  })
})
