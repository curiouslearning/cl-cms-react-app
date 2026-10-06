import { render, screen } from '@testing-library/react'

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
    expect(screen.getByText('secondary')).toHaveClass('MuiTypography-body2')
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a language')
    expect(screen.getByText('sw').tagName).toBe('CODE')
    // Still in the accessibility tree, only clipped visually.
    expect(screen.getByText('Actions')).toBeInTheDocument()
  })
})
