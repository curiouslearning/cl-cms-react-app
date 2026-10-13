import { ThemeProvider } from '@mui/material/styles'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Form from '@rjsf/mui'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { theme } from '@/app/theme'
import { ApiProvider, type CmsApi, type Grapheme, type JsonObject } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { CmsOptionsProvider } from './cmsOptions'
import { FORM_TEMPLATES, FORM_UI, FORM_WIDGETS } from './formSettings'
import { createFormValidator, formSchema } from './schemaTools'

/** A content schema with each kind of string field (spec 009, contract §5). */
const schema: JsonObject = {
  'x-schema-version': '1',
  type: 'object',
  properties: {
    title: { title: 'Game title', type: 'string' },
    stone: { title: 'Stone text', description: 'The letter printed on the stone.', type: 'string', 'x-cms-source': 'grapheme' },
    prompt: { title: 'Prompt text', type: 'string', 'x-cms-source': ['grapheme', 'word'] },
    other: { title: 'Picture', type: 'string', 'x-cms-source': 'image' },
  },
}
const rjsfSchema = formSchema(schema)

type Data = Record<string, string | undefined>

/** The form's data, its string fields kept (the schema has nothing else). */
function toData(value: unknown): Data {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

interface HarnessProps {
  readonly api: CmsApi
  readonly langCode?: string
  readonly initial?: Data
  readonly spy?: (data: Data) => void
}

function Harness({ api, langCode = 'en', initial = {}, spy }: HarnessProps) {
  const [data, setData] = useState<Data>(initial)
  const [validator] = useState(createFormValidator)
  return (
    <ThemeProvider theme={theme}>
      {/* The page's and the card's headings, as on the content page. */}
      <h1>Apps</h1>
      <h2>Content</h2>
      <ApiProvider api={api}>
        <CmsOptionsProvider schema={schema} langCode={langCode}>
          <Form
            tagName="div"
            schema={rjsfSchema}
            validator={validator}
            formData={data}
            uiSchema={FORM_UI}
            templates={FORM_TEMPLATES}
            widgets={FORM_WIDGETS}
            noHtml5Validate
            onChange={(event) => {
              const next = toData(event.formData)
              setData(next)
              spy?.(next)
            }}
          />
        </CmsOptionsProvider>
      </ApiProvider>
    </ThemeProvider>
  )
}

function setup(props: Omit<HarnessProps, 'api' | 'spy'> = {}) {
  const { api } = createMockApi({ signedInAs: 'user' })
  const spy = jest.fn<undefined, [Data]>()
  const view = render(<Harness api={api} spy={spy} {...props} />)
  const rerender = (next: Omit<HarnessProps, 'api' | 'spy'>) => view.rerender(<Harness api={api} spy={spy} {...next} />)
  return { api, spy, view, rerender }
}

const picker = (name: string) => screen.getByRole('combobox', { name })
const last = (spy: jest.Mock<undefined, [Data]>): Data => spy.mock.calls.at(-1)?.[0] ?? {}
/** Opens a picker's list with the keyboard and waits for its options. */
async function openList(name: string) {
  await userEvent.click(picker(name))
  await userEvent.keyboard('{ArrowDown}')
  return screen.findByRole('listbox')
}
const optionNames = (root: HTMLElement) => within(root).getAllByRole('option').map((o) => o.textContent)

describe('CmsPickerWidget: letters and words from the CMS (spec 009, US1)', () => {
  it('labels the picker with the schema’s title, its help being the description (scenario 1)', () => {
    setup()
    expect(picker('Stone text')).toHaveAccessibleDescription(/The letter printed on the stone\./)
    expect(picker('Prompt text')).toBeInTheDocument()
  })

  it('offers the content language’s graphemes (scenario 1)', async () => {
    setup()
    const list = await openList('Stone text')
    expect(await within(list).findAllByRole('option')).toHaveLength(26)
    expect(optionNames(list).slice(0, 3)).toEqual(['a', 'b', 'c'])
  })

  it('shows graphemes and words in two labelled groups for a field that takes both (scenario 2)', async () => {
    setup()
    await openList('Prompt text')
    const graphemes = await screen.findByRole('group', { name: 'Graphemes' })
    expect(optionNames(graphemes)).toHaveLength(26)
    expect(optionNames(screen.getByRole('group', { name: 'Words' }))).toEqual(['cat', 'dog', 'map'])
  })

  it('narrows the list while typing, ignoring case, and writes the option chosen with the mouse (scenario 3)', async () => {
    const { spy } = setup()
    await openList('Prompt text')
    await screen.findByRole('group', { name: 'Words' })
    await userEvent.type(picker('Prompt text'), 'A')
    expect(optionNames(screen.getByRole('group', { name: 'Graphemes' }))).toEqual(['a'])
    expect(optionNames(screen.getByRole('group', { name: 'Words' }))).toEqual(['cat', 'map'])
    await userEvent.click(screen.getByRole('option', { name: 'cat' }))
    expect(last(spy)['prompt']).toBe('cat')
    expect(picker('Prompt text')).toHaveValue('cat')
  })

  it('chooses with the arrow keys and Enter (scenario 3, FR-011)', async () => {
    const { spy } = setup()
    await openList('Prompt text')
    await screen.findByRole('group', { name: 'Words' })
    await userEvent.type(picker('Prompt text'), 'do')
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['dog'])
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(last(spy)['prompt']).toBe('dog')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('keeps typed text that isn’t an option and flags it "Not in CMS" (scenario 4)', async () => {
    const { spy } = setup()
    await openList('Stone text')
    await userEvent.type(picker('Stone text'), 'zz')
    expect(last(spy)['stone']).toBe('zz')
    expect(screen.getByText('Not in CMS')).toBeInTheDocument()
    expect(picker('Stone text')).toHaveAccessibleDescription(/Not in CMS/)
    // Case and spaces count (edge case).
    await userEvent.clear(picker('Stone text'))
    await userEvent.type(picker('Stone text'), 'C')
    expect(screen.getByText('Not in CMS')).toBeInTheDocument()
  })

  it('shows no hint for a CMS value or an empty field (scenario 5)', async () => {
    setup({ initial: { stone: 'c', prompt: 'map' } })
    await openList('Stone text')
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
    await userEvent.clear(picker('Stone text'))
    expect(picker('Stone text')).toHaveValue('')
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
  })

  it('shows no hint before the options have loaded', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    let release: (value: Grapheme[]) => void = () => undefined
    const real = api.graphemes.list.bind(api.graphemes)
    jest.spyOn(api.graphemes, 'list').mockReturnValue(new Promise((resolve) => (release = resolve)))
    render(<Harness api={api} initial={{ stone: 'zz' }} />)
    expect(picker('Stone text')).toHaveValue('zz')
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
    release(await real('en'))
    expect(await screen.findByText('Not in CMS')).toBeInTheDocument()
  })

  it('re-checks the values against a newly chosen language, keeping them (scenario 6)', async () => {
    const { spy, rerender } = setup({ initial: { stone: 'c' } })
    await openList('Stone text')
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
    rerender({ langCode: 'sw', initial: { stone: 'c' } })
    expect(await screen.findByText('Not in CMS')).toBeInTheDocument()
    expect(picker('Stone text')).toHaveValue('c')
    expect(spy).not.toHaveBeenCalled()
  })

  it('changes only the field that was picked: no auto-fill (scenario 8)', async () => {
    const { spy } = setup({ initial: { title: 'T', stone: 'a', prompt: 'b' } })
    await openList('Prompt text')
    await userEvent.click(await screen.findByRole('option', { name: 'cat' }))
    expect(last(spy)).toEqual({ title: 'T', stone: 'a', prompt: 'cat' })
  })

  it('leaves plain string fields, and fields with only unknown sources, as text fields (FR-001, contract §5)', () => {
    setup()
    expect(screen.getByRole('textbox', { name: 'Game title' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Picture' })).toBeInTheDocument()
  })

  it('drops the hints while no content language is chosen (scenario 10)', async () => {
    const { rerender } = setup({ initial: { stone: 'zz' } })
    await screen.findByText('Not in CMS')
    rerender({ langCode: '', initial: { stone: 'zz' } })
    await waitFor(() => expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument())
    expect(picker('Stone text')).toHaveValue('zz')
  })

  it('has no axe violations, closed and with the grouped list open (FR-011)', async () => {
    const { view } = setup({ initial: { stone: 'zz' } })
    await screen.findByText('Not in CMS')
    expect(await axe(view.container)).toHaveNoViolations()
    await openList('Prompt text')
    await screen.findByRole('group', { name: 'Words' })
    // The list is portalled to the end of <body>, as every MUI popup; it is checked on its own.
    const popup = screen.getByRole('listbox').parentElement
    expect(popup).not.toBeNull()
    if (popup) expect(await axe(popup)).toHaveNoViolations()
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
