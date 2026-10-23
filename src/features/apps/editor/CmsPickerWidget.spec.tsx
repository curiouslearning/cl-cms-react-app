import { ThemeProvider } from '@mui/material/styles'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Form from '@rjsf/mui'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { theme } from '@/app/theme'
import { ApiProvider, type CmsApi, type Grapheme, type JsonObject } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'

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
  readonly readonly?: boolean
  readonly spy?: (data: Data) => void
}

function Harness({ api, langCode = 'en', initial = {}, readonly = false, spy }: HarnessProps) {
  const [data, setData] = useState<Data>(initial)
  const [validator] = useState(createFormValidator)
  return (
    <ThemeProvider theme={theme}>
      {/* The page's landmark and headings, as on the content page. */}
      <main>
        <h1>Apps</h1>
        <h2>Content</h2>
        <ApiProvider api={api}>
          <CmsOptionsProvider schema={schema} langCode={langCode} readOnly={readonly}>
            <Form
              tagName="div"
              readonly={readonly}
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
      </main>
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

  it('shows no hint when the graphemes can’t be loaded, even though the words loaded (scenario 11, QA round 1)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    jest.spyOn(api.graphemes, 'list').mockRejectedValue(new Error('Graphemes unavailable'))
    const words = jest.spyOn(api.words, 'list')
    render(<Harness api={api} initial={{ stone: 'zz', prompt: 'qq' }} />)
    await waitFor(() => expect(words).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
    // The fields still take any text.
    await userEvent.type(picker('Stone text'), 'x')
    expect(picker('Stone text')).toHaveValue('zzx')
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
    // The whole page, `region` on (jest-axe turns it off by default): the open list stays inside <main> (QA round 1).
    expect(screen.getByRole('listbox').closest('main')).not.toBeNull()
    expect(await axe(document.body, { rules: { region: { enabled: true } } })).toHaveNoViolations()
  })
})

describe('CmsPickerWidget: recordings from the CMS (spec 009, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  const audioSchema: JsonObject = {
    'x-schema-version': '1',
    type: 'object',
    properties: {
      recording: { title: 'Prompt recording', description: 'Recording played for the prompt.', type: 'string', 'x-cms-source': 'audio' },
    },
  }
  const audioRjsf = formSchema(audioSchema)
  const LEGACY = 'https://feedthemonster.curiouscontent.org/lang/english/audios/a.mp3'
  const soundLink = `${window.location.origin}/api/public/graphemes/${seedIds.grapheme('a')}/sounds/${seedIds.sound('a')}/audio`
  const wordLink = `${window.location.origin}/api/public/words/${seedIds.word('cat')}/audio`

  function AudioHarness({ api, initial, spy }: { readonly api: CmsApi; readonly initial: Data; readonly spy: (d: Data) => void }) {
    const [data, setData] = useState<Data>(initial)
    const [validator] = useState(createFormValidator)
    return (
      <ThemeProvider theme={theme}>
        <main>
          <h1>Apps</h1>
          <h2>Content</h2>
          <ApiProvider api={api}>
            <CmsOptionsProvider schema={audioSchema} langCode="en">
              <Form
                tagName="div"
                schema={audioRjsf}
                validator={validator}
                formData={data}
                uiSchema={FORM_UI}
                templates={FORM_TEMPLATES}
                widgets={FORM_WIDGETS}
                noHtml5Validate
                onChange={(event) => {
                  const next = toData(event.formData)
                  setData(next)
                  spy(next)
                }}
              />
            </CmsOptionsProvider>
          </ApiProvider>
        </main>
      </ThemeProvider>
    )
  }

  /** English with recordings for the sound of "a" and the word "cat" (the seed has none). */
  async function setupAudio(initial: Data = {}) {
    const { api } = createMockApi({ signedInAs: 'user' })
    const mp3 = new File(['id3'], 'a.mp3', { type: 'audio/mpeg' })
    await api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), mp3)
    await api.words.uploadAudio(seedIds.word('cat'), mp3)
    const spy = jest.fn<undefined, [Data]>()
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const view = render(<AudioHarness api={api} initial={initial} spy={spy} />)
    return { api, spy, play, view }
  }
  const played = (play: jest.SpyInstance) => play.mock.contexts.map((audio) => (audio instanceof HTMLMediaElement ? audio.src : ''))

  it('offers each grapheme sound and word with a recording, in two groups (scenario 12)', async () => {
    await setupAudio()
    await openList('Prompt recording')
    expect(optionNames(await screen.findByRole('group', { name: 'Grapheme sounds' }))).toEqual(['a — /a/'])
    expect(optionNames(screen.getByRole('group', { name: 'Words' }))).toEqual(['cat'])
  })

  it('narrows the list on the recordings’ labels, not their links (scenario 3, QA round 1)', async () => {
    await setupAudio()
    await openList('Prompt recording')
    await screen.findByRole('group', { name: 'Words' })
    // Every link holds "c" (in "localhost", "public", "graphemes"), so matching links would keep both options.
    await userEvent.type(picker('Prompt recording'), 'c')
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['cat'])
  })

  it('writes the chosen recording’s public link and says which recording it is (scenario 13)', async () => {
    const { spy } = await setupAudio()
    await openList('Prompt recording')
    await userEvent.click(await screen.findByRole('option', { name: 'a — /a/' }))
    expect(last(spy)['recording']).toBe(soundLink)
    expect(picker('Prompt recording')).toHaveValue(soundLink)
    expect(picker('Prompt recording')).toHaveAccessibleDescription(/From CMS: a — \/a\//)
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
  })

  it('plays an option from the open list without choosing it (scenario 14)', async () => {
    const { spy, play } = await setupAudio()
    await openList('Prompt recording')
    const option = await screen.findByRole('option', { name: 'cat' })
    await userEvent.click(within(option).getByTitle('Play cat'))
    expect(played(play)).toEqual([expect.stringMatching(/^data:audio\/mpeg;base64,/)])
    expect(spy).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('plays the field’s recording with its Play button, from the keyboard (scenario 15)', async () => {
    const { play } = await setupAudio({ recording: wordLink })
    await screen.findByText('From CMS: cat')
    await userEvent.click(picker('Prompt recording'))
    await userEvent.keyboard('{Escape}')
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Play Prompt recording' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    // The CMS's own address of the word's recording (research R5).
    expect(played(play)).toEqual([expect.stringMatching(/^data:audio\/mpeg;base64,/)])
  })

  it('says when the recording can’t be played (scenario 15)', async () => {
    const { play } = await setupAudio({ recording: LEGACY })
    play.mockRejectedValue(new Error('no supported source'))
    await userEvent.click(screen.getByRole('button', { name: 'Play Prompt recording' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't play the recording: no supported source")
  })

  it('flags a recording that isn’t one of the language’s, and plays the value itself (scenario 16)', async () => {
    const { play } = await setupAudio({ recording: LEGACY })
    expect(await screen.findByText('Not in CMS')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Play Prompt recording' }))
    expect(played(play)).toEqual([LEGACY])
  })

  it('disables Play while the field is empty', async () => {
    await setupAudio()
    expect(screen.getByRole('button', { name: 'Play Prompt recording' })).toBeDisabled()
  })

  it('has no axe violations, closed and with the list open (FR-011)', async () => {
    const { view } = await setupAudio({ recording: soundLink })
    await screen.findByText('From CMS: a — /a/')
    expect(await axe(view.container)).toHaveNoViolations()
    await openList('Prompt recording')
    await screen.findByRole('group', { name: 'Words' })
    expect(screen.getByRole('listbox').closest('main')).not.toBeNull()
    expect(await axe(document.body, { rules: { region: { enabled: true } } })).toHaveNoViolations()
  })
})

describe('CmsPickerWidget for contributors (spec 009, US3)', () => {
  it('shows annotated values as read-only text: no list, no hint, nothing requested (scenario 17)', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const graphemes = jest.spyOn(api.graphemes, 'list')
    const words = jest.spyOn(api.words, 'list')
    const { container } = render(<Harness api={api} readonly initial={{ stone: 'zz', prompt: 'cat' }} />)
    const stone = screen.getByRole('textbox', { name: 'Stone text' })
    expect(stone).toHaveValue('zz')
    expect(stone).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Prompt text' })).toHaveValue('cat')
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByText('Not in CMS')).not.toBeInTheDocument()
    expect(graphemes).not.toHaveBeenCalled()
    expect(words).not.toHaveBeenCalled()
    expect(await axe(container)).toHaveNoViolations()
  })
})
