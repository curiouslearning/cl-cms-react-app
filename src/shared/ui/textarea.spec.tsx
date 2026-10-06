import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { Textarea } from './textarea'

function Notes() {
  const [value, setValue] = useState('')
  return <Textarea aria-label="Version notes" value={value} onChange={(e) => setValue(e.target.value)} />
}

describe('Textarea (spec 004, T007)', () => {
  it('is a multi-line MUI outlined input, controlled', async () => {
    render(<Notes />)
    const area = screen.getByRole('textbox', { name: 'Version notes' })
    expect(area.tagName).toBe('TEXTAREA')
    expect(area.closest('.MuiOutlinedInput-root')).not.toBeNull()
    await userEvent.type(area, 'Fix audio')
    expect(area).toHaveValue('Fix audio')
  })
})
