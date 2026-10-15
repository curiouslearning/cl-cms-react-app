import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import type { SchemaReading } from '../model/appRules'
import { SchemaFileField } from './SchemaFileField'

function Harness({ missing = null }: { readonly missing?: string | null }) {
  const [reading, setReading] = useState<SchemaReading | null>(null)
  return <SchemaFileField reading={reading} onRead={setReading} missing={missing} />
}

describe('SchemaFileField (spec 008, research R5)', () => {
  it('shows the version a picked schema declares', async () => {
    render(<Harness />)
    expect(screen.getByLabelText('Schema file (JSON)')).toHaveAccessibleDescription('No file chosen yet.')
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), new File(['{"x-schema-version":"4.1.0"}'], 's.json', { type: 'application/json' }))
    expect(await screen.findByText('Schema version: 4.1.0')).toBeInTheDocument()
    expect(screen.getByLabelText('Schema file (JSON)')).not.toHaveAttribute('aria-invalid')
  })

  it('shows why a file can’t be used, as the field’s description', async () => {
    render(<Harness />)
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), new File(['[]'], 's.json', { type: 'application/json' }))
    expect(await screen.findByText('The schema must be a JSON object.')).toBeInTheDocument()
    expect(screen.getByLabelText('Schema file (JSON)')).toHaveAccessibleDescription('The schema must be a JSON object.')
  })

  it('says a file is missing when asked to, and has no axe violations', async () => {
    const { container } = render(<Harness missing="Choose a schema file." />)
    expect(screen.getByLabelText('Schema file (JSON)')).toHaveAttribute('aria-invalid', 'true')
    expect(await axe(container)).toHaveNoViolations()
  })
})
