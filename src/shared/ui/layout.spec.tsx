import { ThemeProvider } from '@mui/material/styles'
import { render, screen } from '@testing-library/react'

import { theme } from '@/app/theme'

import { Code, ErrorText, Field, FieldGrid, Muted, Row, VisuallyHidden } from './layout'

describe('layout pieces (spec 004, T012)', () => {
  it('renders secondary text, alerts, code and hidden text with MUI and the right semantics', () => {
    render(
      <FieldGrid>
        <Field>
          <Muted>secondary</Muted>
          <ErrorText>Pick a language</ErrorText>
        </Field>
        <Row>
          <Code>sw</Code>
          <VisuallyHidden>Actions</VisuallyHidden>
        </Row>
      </FieldGrid>,
    )
    expect(screen.getByText('secondary')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a language')
    expect(screen.getByText('sw').tagName).toBe('CODE')
    // Still in the accessibility tree, only clipped visually.
    expect(screen.getByText('Actions')).toBeInTheDocument()
  })

  it('draws secondary text and errors in the theme colors (computed style; QA MUI-5, T032)', () => {
    render(
      <ThemeProvider theme={theme}>
        <Muted>secondary</Muted>
        <ErrorText>Pick a language</ErrorText>
      </ThemeProvider>,
    )
    expect(getComputedStyle(screen.getByText('secondary')).color).toBe('var(--mui-palette-text-secondary)')
    expect(getComputedStyle(screen.getByRole('alert')).color).toBe('var(--mui-palette-error-main)')
  })

  it('draws hidden text 1 px by 1 px, not as wide as the page, and keeps it in the document (Git Issue 150, US1)', () => {
    render(<VisuallyHidden>Actions</VisuallyHidden>)
    const hidden = getComputedStyle(screen.getByText('Actions'))
    expect([hidden.position, hidden.width, hidden.height]).toEqual(['absolute', '1px', '1px'])
  })

  it('draws code in the mono stack (spec 015, US1 scenario 5)', () => {
    render(
      <ThemeProvider theme={theme}>
        <Code>sw-2026-10-30.1</Code>
      </ThemeProvider>,
    )
    expect(getComputedStyle(screen.getByText('sw-2026-10-30.1')).fontFamily).toBe(theme.typography.mono.fontFamily)
  })

  it('keeps hidden text to a 1 px box, not the width of its container (found in the browser, Git Issue 120)', () => {
    render(
      <ThemeProvider theme={theme}>
        <VisuallyHidden>It has no version for the active schema version.</VisuallyHidden>
      </ThemeProvider>,
    )
    const style = getComputedStyle(screen.getByText('It has no version for the active schema version.'))
    // In MUI `sx`, 1 means 100%: a hidden span as wide as the page made it scroll sideways.
    expect([style.width, style.height, style.margin]).toEqual(['1px', '1px', '-1px'])
  })
})
