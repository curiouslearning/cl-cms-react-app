import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import type { ManifestEntry } from '@/shared/api'

import { EntryFields } from './EntryParts'

const entry = (userType: string | null): ManifestEntry => ({
  engineSlug: 'wordgarden',
  bookSlug: null,
  langCode: 'sw',
  channel: 'production',
  pinnedVersion: null,
  title: null,
  userType,
  cacheable: true,
})

/** Holds the entry as the editor does, so a change re-renders the fields. */
function Harness({ initial, onChange }: { readonly initial: ManifestEntry; readonly onChange: (e: ManifestEntry) => void }) {
  const [current, setCurrent] = useState(initial)
  return (
    <EntryFields
      entry={current}
      versions={[]}
      defaultTitle="Word Garden"
      onChange={(next) => {
        setCurrent(next)
        onChange(next)
      }}
    />
  )
}

describe('EntryFields: user type (T031, T043)', () => {
  it('shows a stored unknown user type, and picking a known one replaces it', async () => {
    const onChange = jest.fn()
    render(<Harness initial={entry('teacher')} onChange={onChange} />)
    const select = screen.getByLabelText('User type')
    expect(select).toHaveDisplayValue('(unknown: teacher)')
    await userEvent.selectOptions(select, 'parent')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ userType: 'parent' }))
    // Once replaced, the unknown value is no longer offered.
    expect(within(select).queryByRole('option', { name: '(unknown: teacher)' })).not.toBeInTheDocument()
  })

  it('goes back to the engine default when that is picked', async () => {
    const onChange = jest.fn()
    render(<Harness initial={entry('teacher')} onChange={onChange} />)
    await userEvent.selectOptions(screen.getByLabelText('User type'), '')
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ userType: null }))
  })

  it.each([null, 'child'])('never offers an unknown option for a new or known entry (%s)', (userType) => {
    render(<Harness initial={entry(userType)} onChange={() => undefined} />)
    const options = within(screen.getByLabelText('User type')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['engine default', 'child', 'parent', 'both'])
  })
})
