import { ThemeProvider } from '@mui/material/styles'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { theme } from '@/app/theme'
import type { Definition, DefinitionNode, Field } from '@/shared/api'

import { SchemaBuilder } from './SchemaBuilder'

const f = (key: string, node: DefinitionNode = { type: 'string' }, required = false): Field => ({ key, required, node })
const start: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '1.0.0',
  root: {
    type: 'object',
    fields: [
      f('title', { type: 'string' }, true),
      f('meta', { type: 'object', fields: [f('level')] }),
      f('extra', { type: 'raw', schema: { type: 'string', format: 'email' } }),
      f('last'),
    ],
  },
  definitions: { stone: { type: 'object', fields: [f('StoneText')] } },
}

/** The definition after the last edit. */
let latest: Definition = start
const track = (definition: Definition) => {
  latest = definition
}
function Harness({ initial = start }: { readonly initial?: Definition }) {
  const [definition, setDefinition] = useState(initial)
  return (
    <SchemaBuilder
      definition={definition}
      onChange={(next) => {
        track(next)
        setDefinition(next)
      }}
    />
  )
}
const setup = (initial?: Definition) => {
  track(initial ?? start)
  return render(
    <ThemeProvider theme={theme}>
      <Harness {...(initial ? { initial } : {})} />
    </ThemeProvider>,
  )
}
const tree = () => within(screen.getByRole('list', { name: 'Schema fields' }))
const labels = () => tree().getAllByRole('button', { pressed: false }).concat(tree().getAllByRole('button', { pressed: true }))
const rootKeys = () => (latest.root.fields ?? []).map((x) => x.key)

describe('SchemaBuilder: the tree (spec 013, US1)', () => {
  it('shows the root fields, then the named definitions, as rows (scenario 1)', () => {
    setup()
    const rows = tree().getAllByRole('listitem').map((li) => li.textContent)
    expect(rows[0]).toMatch(/^Document/)
    expect(rows.slice(1, 6).map((t) => t?.split(/(Text|Object|As-is)/)[0])).toEqual(['title', 'meta', 'level', 'extra', 'last'])
    expect(rows.at(-2)).toMatch(/^stone/)
    expect(rows.at(-1)).toMatch(/^StoneText/)
    expect(labels().length).toBeGreaterThan(0)
  })

  it('moves a field with the keyboard, keeping focus on the used button on the moved row (scenario 4)', async () => {
    setup()
    const down = tree().getByRole('button', { name: 'Move "title" down' })
    down.focus()
    await userEvent.keyboard('{Enter}')
    expect(rootKeys()).toEqual(['meta', 'title', 'extra', 'last'])
    expect(tree().getByRole('button', { name: 'Move "title" down' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{Enter}')
    expect(rootKeys()).toEqual(['meta', 'extra', 'last', 'title'])
    // At the end, Move down is disabled and keeps focus; pressing it does nothing.
    expect(tree().getByRole('button', { name: 'Move "title" down' })).toHaveAttribute('aria-disabled', 'true')
    expect(tree().getByRole('button', { name: 'Move "title" down' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(rootKeys()).toEqual(['meta', 'extra', 'last', 'title'])
    expect(tree().getByRole('button', { name: 'Move "meta" up' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('indents a field into the object above and outdents it back, focus kept (scenario 4; Clarifications)', async () => {
    setup()
    expect(tree().getByRole('button', { name: 'Indent "title"' })).toHaveAttribute('aria-disabled', 'true')
    expect(tree().getByRole('button', { name: 'Outdent "title"' })).toHaveAttribute('aria-disabled', 'true')
    // "last" is under a raw fragment, which holds no fields.
    expect(tree().getByRole('button', { name: 'Indent "last"' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(tree().getByRole('button', { name: 'Move "last" up' }))
    await userEvent.click(tree().getByRole('button', { name: 'Indent "last"' }))
    expect(rootKeys()).toEqual(['title', 'meta', 'extra'])
    expect(tree().getByRole('button', { name: 'Indent "last"' })).toHaveFocus()
    await userEvent.click(tree().getByRole('button', { name: 'Indent "extra"' }))
    expect(rootKeys()).toEqual(['title', 'meta'])
    const meta = latest.root.fields?.[1]?.node
    expect(meta?.type === 'object' ? meta.fields.map((x) => x.key) : null).toEqual(['level', 'last', 'extra'])
    await userEvent.click(tree().getByRole('button', { name: 'Outdent "level"' }))
    expect(rootKeys()).toEqual(['title', 'meta', 'level'])
    expect(tree().getByRole('button', { name: 'Outdent "level"' })).toHaveFocus()
  })

  it('keeps a key exactly as typed, with spaces and capitals, and edits required, title and description (scenario 3)', async () => {
    setup()
    await userEvent.click(tree().getByRole('button', { name: /^last/ }))
    const key = screen.getByRole('textbox', { name: 'Key' })
    await userEvent.clear(key)
    await userEvent.type(key, 'Select your player ')
    expect(latest.root.fields?.[3]?.key).toBe('Select your player ')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Required' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Player')
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Said first')
    expect(latest.root.fields?.[3]).toEqual({ key: 'Select your player ', required: true, node: { type: 'string', title: 'Player', description: 'Said first' } })
    expect(tree().getByRole('button', { name: /^Select your player/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows an imported raw fragment read-only and lets it be deleted (scenario 6)', async () => {
    setup()
    await userEvent.click(tree().getByRole('button', { name: /^extra/ }))
    expect(screen.getByText(/"format": "email"/)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument()
    await userEvent.click(tree().getByRole('button', { name: 'Delete "extra"' }))
    expect(rootKeys()).toEqual(['title', 'meta', 'last'])
    // The selection and focus move to the parent (edge case).
    expect(tree().getByRole('button', { name: /^Document/ })).toHaveFocus()
    expect(tree().getByRole('button', { name: /^Document/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('adds a field to the document, an object or a definition, selecting it', async () => {
    setup()
    await userEvent.click(tree().getByRole('button', { name: 'Add field to Document' }))
    expect(rootKeys()).toEqual(['title', 'meta', 'extra', 'last', 'field 5'])
    expect(tree().getByRole('button', { name: /^field 5/ })).toHaveFocus()
    await userEvent.click(tree().getByRole('button', { name: 'Add field to definition "stone"' }))
    const stone = latest.definitions['stone']
    expect(stone?.type === 'object' ? stone.fields.map((x) => x.key) : null).toEqual(['StoneText', 'field 2'])
  })

  it('has no accessibility violations', async () => {
    const { container } = setup()
    expect(await axe(container)).toHaveNoViolations()
  })
})
