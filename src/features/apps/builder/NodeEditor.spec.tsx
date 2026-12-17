import { ThemeProvider } from '@mui/material/styles'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { theme } from '@/app/theme'
import type { Definition, DefinitionNode, Field } from '@/shared/api'

import { SchemaBuilder } from './SchemaBuilder'

const f = (key: string, node: DefinitionNode = { type: 'string' }): Field => ({ key, required: false, node })
const start: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '1.0.0',
  root: { type: 'object', fields: [f('x'), f('audio', { type: 'ref', definition: 'audioUrl' }), f('extra', { type: 'raw', schema: { type: 'string', format: 'email' } })] },
  definitions: { audioUrl: { type: 'string', pattern: '^https?://' }, stone: { type: 'object', fields: [f('StoneText')] } },
}

let latest: Definition = start
const track = (definition: Definition) => {
  latest = definition
}
function Harness() {
  const [definition, setDefinition] = useState(start)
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
function setup() {
  track(start)
  return render(
    <ThemeProvider theme={theme}>
      <Harness />
    </ThemeProvider>,
  )
}
const tree = () => within(screen.getByRole('list', { name: 'Schema fields' }))
const x = () => latest.root.fields?.[0]?.node
const chooseType = async (label: string) => userEvent.selectOptions(screen.getByRole('combobox', { name: 'Type' }), label)

describe('NodeEditor: every type and its options (spec 013, US1 scenario 2)', () => {
  beforeEach(async () => {
    setup()
    await userEvent.click(tree().getByRole('button', { name: /^x/ }))
  })

  it('offers every type except the imported fragment', () => {
    const options = within(screen.getByRole('combobox', { name: 'Type' })).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual([
      'Text',
      'Whole number',
      'Number',
      'Yes / no',
      'Choice list',
      'Object',
      'Map (any keys)',
      'List',
      'One of several types',
      'Reference (grapheme, word, sound, syllable, sentence)',
      'Named definition',
    ])
  })

  it('edits a text field’s lengths, pattern, default and picker hint, and removes an emptied option', async () => {
    await userEvent.type(screen.getByRole('textbox', { name: 'Minimum length' }), '2')
    await userEvent.type(screen.getByRole('textbox', { name: 'Maximum length' }), '9')
    await userEvent.type(screen.getByRole('textbox', { name: 'Pattern' }), '^a')
    await userEvent.type(screen.getByRole('textbox', { name: 'Default' }), 'ab')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Words' }))
    expect(x()).toEqual({ type: 'string', minLength: 2, maxLength: 9, pattern: '^a', default: 'ab', pickFrom: ['word'] })
    await userEvent.clear(screen.getByRole('textbox', { name: 'Minimum length' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Words' }))
    expect(x()).toEqual({ type: 'string', maxLength: 9, pattern: '^a', default: 'ab' })
  })

  it('keeps a number being typed as a draft and refuses a fraction for a whole number', async () => {
    await chooseType('Whole number')
    const minimum = screen.getByRole('textbox', { name: 'Minimum' })
    await userEvent.type(minimum, '-')
    expect(minimum).toHaveValue('-')
    expect(screen.getByText('Enter a whole number.')).toBeInTheDocument()
    await userEvent.type(minimum, '3')
    await userEvent.type(screen.getByRole('textbox', { name: 'Maximum' }), '1.5')
    expect(x()).toEqual({ type: 'integer', minimum: -3, maximum: 1 })
    await chooseType('Number')
    await userEvent.type(screen.getByRole('textbox', { name: 'Default' }), '1.5')
    expect(x()).toEqual({ type: 'number', default: 1.5 })
  })

  it('sets a yes/no default', async () => {
    await chooseType('Yes / no')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Default' }), 'No (false)')
    expect(x()).toEqual({ type: 'boolean', default: false })
  })

  it('edits a choice list, keeping numbers and booleans as such, with a default among the choices (edge case)', async () => {
    await chooseType('Choice list')
    await userEvent.click(screen.getByRole('button', { name: 'Add choice' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of Choice 2' }), 'Number')
    const second = screen.getByRole('textbox', { name: 'Choice 2' })
    await userEvent.clear(second)
    await userEvent.type(second, '7')
    await userEvent.click(screen.getByRole('button', { name: 'Add choice' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of Choice 3' }), 'Yes / no')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Default' }), '7')
    expect(x()).toEqual({ type: 'enum', values: ['option 1', 7, false], default: 7 })
    await userEvent.click(screen.getByRole('button', { name: 'Remove choice 2' }))
    expect(x()).toEqual({ type: 'enum', values: ['option 1', false] })
  })

  it('edits a list’s item counts and a map, saying where their parts are edited', async () => {
    await chooseType('List')
    await userEvent.type(screen.getByRole('textbox', { name: 'Minimum items' }), '1')
    expect(x()).toEqual({ type: 'array', items: { type: 'string' }, minItems: 1 })
    expect(tree().getByRole('button', { name: /^Items/ })).toBeInTheDocument()
    await chooseType('Map (any keys)')
    expect(screen.getByText(/every other key uses the type of its “Other keys” row/)).toBeInTheDocument()
    expect(tree().getByRole('button', { name: /^Other keys/ })).toBeInTheDocument()
  })

  it('edits a union’s 2–4 option types and their constraints, and its default', async () => {
    await chooseType('One of several types')
    expect(x()).toEqual({ type: 'union', options: [{ type: 'string' }, { type: 'number' }] })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Yes / no' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Text: maximum length' }), '4')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Number' }))
    expect(x()).toEqual({ type: 'union', options: [{ type: 'string', maxLength: 4 }, { type: 'boolean' }] })
    // Two types are the minimum: the last two can't be unchecked.
    await userEvent.click(screen.getByRole('checkbox', { name: 'Text' }))
    expect(x()).toEqual({ type: 'union', options: [{ type: 'string', maxLength: 4 }, { type: 'boolean' }] })
    await userEvent.click(screen.getByRole('button', { name: 'Add a default' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Default' }), 'hi')
    expect(x()).toMatchObject({ default: 'hi' })
  })

  it('edits a reference’s kinds in any non-empty combination', async () => {
    await chooseType('Reference (grapheme, word, sound, syllable, sentence)')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sound' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Grapheme' }))
    expect(x()).toEqual({ type: 'reference', to: ['sound'] })
    expect(screen.getByRole('checkbox', { name: 'Sound' })).toBeDisabled()
  })

  it('offers syllables and sentences after the other kinds, in canonical order (Git Issue 114)', async () => {
    await chooseType('Reference (grapheme, word, sound, syllable, sentence)')
    const group = screen.getByRole('group', { name: 'Can point at' })
    expect(within(group).getAllByRole('checkbox').map((c) => c.closest('label')?.textContent)).toEqual(['Grapheme', 'Word', 'Sound', 'Syllable', 'Sentence'])
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Sentence' }))
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Grapheme' }))
    expect(x()).toEqual({ type: 'reference', to: ['sentence'] })
    await userEvent.click(within(group).getByRole('checkbox', { name: 'Syllable' }))
    expect(x()).toEqual({ type: 'reference', to: ['syllable', 'sentence'] })
  })

  it('uses a named definition with a picker hint, keeping the title on a type change', async () => {
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Prompt')
    await chooseType('Named definition')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Definition' }), 'stone')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Recordings' }))
    expect(x()).toEqual({ type: 'ref', definition: 'stone', title: 'Prompt', pickFrom: ['audio'] })
  })

  it('has no accessibility violations', async () => {
    await chooseType('Choice list')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})

describe('named definitions (spec 013, US1 scenario 5)', () => {
  beforeEach(() => setup())

  it('adds a definition and selects its row', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Add definition' }))
    expect(Object.keys(latest.definitions)).toEqual(['audioUrl', 'stone', 'definition3'])
    expect(tree().getByRole('button', { name: /^definition3/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('renames a definition and every use of it, refusing an invalid or taken name', async () => {
    const name = screen.getByRole('textbox', { name: 'Name of definition “audioUrl”' })
    await userEvent.clear(name)
    await userEvent.type(name, 'stone')
    expect(screen.getByText('Another definition has this name.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rename audioUrl' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.clear(name)
    await userEvent.type(name, 'recording')
    await userEvent.click(screen.getByRole('button', { name: 'Rename audioUrl' }))
    expect(Object.keys(latest.definitions)).toEqual(['recording', 'stone'])
    expect(latest.root.fields?.[1]?.node).toEqual({ type: 'ref', definition: 'recording' })
    expect(tree().getByRole('button', { name: /^recording/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('deletes a definition, keeping its uses (the server reports them)', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Delete audioUrl' }))
    expect(Object.keys(latest.definitions)).toEqual(['stone'])
    expect(latest.root.fields?.[1]?.node).toEqual({ type: 'ref', definition: 'audioUrl' })
    await userEvent.click(tree().getByRole('button', { name: /^audio/ }))
    expect(screen.getByRole('combobox', { name: 'Definition' })).toHaveDisplayValue('audioUrl (missing)')
  })
})

describe('an imported fragment (spec 013, US1 scenario 6)', () => {
  it('is replaced by a modelled node when a type is chosen', async () => {
    setup()
    await userEvent.click(tree().getByRole('button', { name: /^extra/ }))
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveDisplayValue('As-is fragment (imported)')
    await chooseType('Text')
    expect(latest.root.fields?.[2]?.node).toEqual({ type: 'string' })
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeInTheDocument()
  })
})
