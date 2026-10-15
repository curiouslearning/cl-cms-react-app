import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'

import { Input } from './input'
import { Label } from './label'

function Named() {
  const [value, setValue] = useState('')
  return (
    <>
      <Label htmlFor="name">Token name</Label>
      <Input id="name" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid aria-describedby="name-error" />
      <span id="name-error">Give the token a name</span>
    </>
  )
}

describe('Input and Label (spec 004, T007)', () => {
  it('is an outlined input, labelled, controlled, with ARIA on the native element', async () => {
    render(<Named />)
    const input = screen.getByLabelText('Token name')
    expect(input.tagName).toBe('INPUT')
    // Drawn as an outlined field: MUI's outline frame sits beside the native control.
    expect(input.parentElement?.querySelector('fieldset')).not.toBeNull()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Give the token a name')
    await userEvent.type(input, 'ci bot')
    expect(input).toHaveValue('ci bot')
    expect(screen.getByText('Token name').tagName).toBe('LABEL')
  })

  it('forwards its ref to the native input, so pages can focus it', () => {
    const ref = createRef<HTMLInputElement>()
    render(<Input ref={ref} aria-label="Code" />)
    expect(ref.current).toBe(screen.getByRole('textbox', { name: 'Code' }))
  })

  it('works as a file input', async () => {
    render(<Input type="file" accept=".zip" aria-label="ZIP file" />)
    const input = screen.getByLabelText('ZIP file')
    expect(input).toHaveAttribute('type', 'file')
    expect(input).toHaveAttribute('accept', '.zip')
    await userEvent.upload(input, new File(['z'], 'a.zip'))
    expect(input).toBeInstanceOf(HTMLInputElement)
  })

  it('can be disabled', () => {
    render(<Input disabled aria-label="Code" />)
    expect(screen.getByRole('textbox', { name: 'Code' })).toBeDisabled()
  })
})
