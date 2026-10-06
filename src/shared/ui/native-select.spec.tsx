import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { Label } from './label'
import { NativeSelect } from './native-select'

function Pick() {
  const [value, setValue] = useState('portrait')
  return (
    <>
      <Label htmlFor="o">Orientation</Label>
      <NativeSelect id="o" value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="portrait">portrait</option>
        <option value="landscape">landscape</option>
      </NativeSelect>
    </>
  )
}

describe('NativeSelect (spec 004, T007)', () => {
  it('is a native select inside an outlined control, labelled and controlled', async () => {
    render(<Pick />)
    const select = screen.getByLabelText('Orientation')
    expect(select.tagName).toBe('SELECT')
    // Drawn as an outlined field: MUI's outline frame sits beside the native control.
    expect(select.parentElement?.querySelector('fieldset')).not.toBeNull()
    await userEvent.selectOptions(select, 'landscape')
    expect(select).toHaveValue('landscape')
  })

  it('can be disabled', () => {
    render(
      <NativeSelect aria-label="Engine" disabled>
        <option>a</option>
      </NativeSelect>,
    )
    expect(screen.getByRole('combobox', { name: 'Engine' })).toBeDisabled()
  })
})
