import { ThemeProvider } from '@mui/material/styles'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { theme } from '@/app/theme'
import { ApiProvider, type CmsApi, type Definition } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { compileDefinition } from '@/shared/api/mock/schema/compile'
import { seedIds } from '@/shared/api/mock/seed'

import { CmsOptionsProvider } from './cmsOptions'
import { DocumentForm, type ProblemSnapshot } from './DocumentForm'
import { createFormValidator, validateDocument } from './schemaTools'

const definition: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '3.0.0',
  root: {
    type: 'object',
    fields: [
      { key: 'StoneText', required: true, node: { type: 'reference', to: ['grapheme'], title: 'Stone text' } },
      { key: 'PromptText', required: false, node: { type: 'reference', to: ['grapheme', 'word'], title: 'Prompt text' } },
      { key: 'PromptAudio', required: false, node: { type: 'reference', to: ['sound'], title: 'Prompt recording' } },
      { key: 'hint', required: false, node: { type: 'string', title: 'Hint', pickFrom: ['word'] } },
      { key: 'Line', required: false, node: { type: 'reference', to: ['syllable', 'sentence'], title: 'Line' } },
    ],
  },
  definitions: {},
}
// The server's authoring schema for it (the mock compiles exactly as the API, contract §5.1).
const schema = compileDefinition(definition).compiled
const C = seedIds.grapheme('c')
const C_SOUND = seedIds.sound('c')

let latest: unknown = null
const track = (value: unknown) => {
  latest = value
}
function Harness({ api, initial = {}, langCode = 'en', readonly = false, problems = null }: { readonly api: CmsApi; readonly initial?: unknown; readonly langCode?: string; readonly readonly?: boolean; readonly problems?: ProblemSnapshot | null }) {
  const [document, setDocument] = useState<unknown>(initial)
  const [validator] = useState(createFormValidator)
  return (
    <ThemeProvider theme={theme}>
      <main>
        <h1>Apps</h1>
        <ApiProvider api={api}>
          <CmsOptionsProvider schema={schema} langCode={langCode} readOnly={readonly}>
            <DocumentForm
              schema={schema}
              validator={validator}
              document={document}
              onChange={(update) =>
                setDocument((d: unknown) => {
                  const next = update(d)
                  track(next)
                  return next
                })
              }
              problems={problems}
              readonly={readonly}
            />
          </CmsOptionsProvider>
        </ApiProvider>
      </main>
    </ThemeProvider>
  )
}
/** A reference picker once the language's items have loaded (it is disabled until then). */
async function picker(name: string) {
  const field = await screen.findByRole('combobox', { name })
  await waitFor(() => expect(field).toBeEnabled())
  return field
}
function setup(props: { initial?: unknown; langCode?: string; readonly?: boolean; role?: 'user' | 'contributor'; prepare?: (mock: ReturnType<typeof createMockApi>) => void } = {}) {
  track(props.initial ?? {})
  const mock = createMockApi({ signedInAs: props.role ?? 'user' })
  props.prepare?.(mock)
  const view = render(<Harness api={mock.api} {...(props.initial === undefined ? {} : { initial: props.initial })} {...(props.langCode === undefined ? {} : { langCode: props.langCode })} readonly={props.readonly ?? false} />)
  return { ...view, mock }
}

describe('CmsRefField: strict references in the content form (spec 013, US5)', () => {
  it('is one picker per reference, offering only the language’s items of its kinds, and writes { type, id } (scenario 1)', async () => {
    setup()
    const stone = await picker('Stone text')
    expect(screen.queryByRole('textbox', { name: 'type' })).not.toBeInTheDocument()
    await userEvent.click(stone)
    const list = within(await screen.findByRole('listbox'))
    expect(list.getAllByRole('group').map((g) => g.getAttribute('aria-labelledby') && within(g).getAllByRole('option')[0]?.textContent)).toEqual(['a'])
    await userEvent.type(stone, 'c')
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'c' }))
    expect(latest).toMatchObject({ StoneText: { type: 'grapheme', id: C } })
    expect(stone).toHaveValue('c')
  })

  it('never keeps free text: leaving with text that matches nothing keeps the previous value (scenario 2)', async () => {
    setup({ initial: { StoneText: { type: 'grapheme', id: C } } })
    const stone = await picker('Stone text')
    await userEvent.type(stone, 'zzz')
    // Focus selects the label, so typing replaces it.
    expect(stone).toHaveValue('zzz')
    await userEvent.tab()
    expect(latest).toEqual({ StoneText: { type: 'grapheme', id: C } })
    expect(stone).toHaveValue('c')
  })

  it('groups graphemes and words, and labels sounds "<grapheme> — <phoneme>" (scenario 3)', async () => {
    setup()
    await userEvent.click(await picker('Prompt text'))
    const groups = within(await screen.findByRole('listbox')).getAllByRole('group')
    expect(groups.map((g) => within(g).getByText(/^(Graphemes|Words)$/).textContent)).toEqual(['Graphemes', 'Words'])
    expect(within(groups[1] ?? document.body).getAllByRole('option').map((o) => o.textContent)).toEqual(['cat', 'dog', 'map'])
    await userEvent.keyboard('{Escape}')
    const audio = screen.getByRole('combobox', { name: 'Prompt recording' })
    await userEvent.type(audio, 'c —')
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'c — /k/' }))
    expect(latest).toMatchObject({ PromptAudio: { type: 'sound', id: C_SOUND } })
  })

  it('offers Play for a chosen sound with a recording', async () => {
    setup({
      prepare: (mock) => {
        const sound = mock.controls.db.sounds.find((s) => s.id === C_SOUND)
        if (sound) sound.audio = { dataUrl: 'data:audio/ogg;base64,AA==', type: 'audio/ogg' }
      },
    })
    const audio = await picker('Prompt recording')
    await userEvent.type(audio, 'c —')
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'c — /k/' }))
    expect(screen.getByRole('button', { name: 'Play c — /k/' })).toBeInTheDocument()
  })

  it('shows a saved reference’s label, and flags one the language doesn’t have (scenario 4)', async () => {
    setup({ initial: { StoneText: { type: 'grapheme', id: C }, PromptText: { type: 'word', id: '60000000-0000-4000-8000-000000000999' } } })
    expect(await picker('Stone text')).toHaveValue('c')
    expect(await screen.findByText(/^Unknown word 60000000-0000-4000-8000-000000000999: the content’s language has no such item/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Prompt text' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('is disabled until a content language is chosen; contributors see the chosen label read-only (scenario 5)', async () => {
    const { unmount } = setup({ langCode: '' })
    expect(await screen.findByRole('combobox', { name: 'Stone text' })).toBeDisabled()
    unmount()
    setup({ initial: { StoneText: { type: 'grapheme', id: C } }, readonly: true, role: 'contributor' })
    expect(await screen.findByText('c')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Stone text' })).not.toBeInTheDocument()
  })

  it('keeps x-cms-source fields as free-text pickers (scenario 7)', async () => {
    setup()
    await picker('Stone text')
    const hint = await screen.findByRole('combobox', { name: 'Hint' })
    await userEvent.type(hint, 'anything at all')
    expect(latest).toMatchObject({ hint: 'anything at all' })
  })

  it('is accepted by the browser check, which registers x-cms-ref (scenario 8)', () => {
    expect(validateDocument(schema, { StoneText: { type: 'grapheme', id: C } })).toEqual({ ok: true, issues: [] })
    const bad = validateDocument(schema, { StoneText: 'c' })
    expect(bad.ok && bad.issues.length).toBeGreaterThan(0)
  })

  it('shows a refused reference’s code explained on its field (scenario 6)', async () => {
    const doc = { StoneText: { type: 'grapheme', id: C } }
    const problems = { document: doc, issues: [{ path: '/StoneText', code: 'REFERENCE_WRONG_LANGUAGE', message: 'In en, not sw.' }] }
    const mock = createMockApi({ signedInAs: 'user' })
    render(<Harness api={mock.api} initial={doc} problems={problems} />)
    const stone = await picker('Stone text')
    expect(stone).toHaveAccessibleDescription(/The chosen item belongs to another language\. Choose one of the content’s language\. \(In en, not sw\.\)/)
    expect(stone).toHaveAttribute('aria-invalid', 'true')
  })

  it('has no accessibility violations, with the list open', async () => {
    const { container } = setup()
    await userEvent.click(await picker('Stone text'))
    await screen.findByRole('listbox')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('CmsRefField: syllables and sentences (Git Issue 114)', () => {
  const syllableId = (mock: ReturnType<typeof createMockApi>, text: string) => mock.controls.db.syllables.find((s) => s.text === text)?.id ?? ''
  const sentenceId = (mock: ReturnType<typeof createMockApi>, text: string) => mock.controls.db.sentences.find((s) => s.text === text)?.id ?? ''

  it('offers the language’s syllables and sentences in two groups, by text, and writes { type, id } for the one chosen', async () => {
    const { mock } = setup()
    await userEvent.click(await picker('Line'))
    const groups = within(await screen.findByRole('listbox')).getAllByRole('group')
    expect(groups.map((g) => within(g).getByText(/^(Syllables|Sentences)$/).textContent)).toEqual(['Syllables', 'Sentences'])
    expect(within(groups[0] ?? document.body).getAllByRole('option').map((o) => o.textContent)).toEqual(['ca', 'do', 'ma'])
    expect(within(groups[1] ?? document.body).getAllByRole('option').map((o) => o.textContent)).toEqual(['The cat sat.', 'Where is the dog?'])
    expect(screen.getByText('Pick a syllable or sentence of the content’s language.')).toBeInTheDocument()
    await userEvent.click(within(groups[1] ?? document.body).getByRole('option', { name: 'Where is the dog?' }))
    expect(latest).toMatchObject({ Line: { type: 'sentence', id: sentenceId(mock, 'Where is the dog?') } })
    expect(screen.getByRole('combobox', { name: 'Line' })).toHaveValue('Where is the dog?')
    expect(screen.queryByRole('button', { name: 'Play Where is the dog?' })).not.toBeInTheDocument()
  })

  it('offers Play for a chosen syllable with a recording', async () => {
    setup({
      prepare: (mock) => {
        const ca = mock.controls.db.syllables.find((s) => s.text === 'ca')
        if (ca) ca.audio = { dataUrl: 'data:audio/ogg;base64,AA==', type: 'audio/ogg' }
      },
    })
    const line = await picker('Line')
    await userEvent.type(line, 'ca')
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'ca' }))
    expect(screen.getByRole('button', { name: 'Play ca' })).toBeInTheDocument()
  })

  it('flags a stored sentence the language doesn’t have, and shows a stored syllable read-only', async () => {
    const missing = '80000000-0000-4000-8000-000000000999'
    const { unmount } = setup({ initial: { StoneText: { type: 'grapheme', id: C }, Line: { type: 'sentence', id: missing } } })
    expect(await screen.findByText(`Unknown sentence ${missing}: the content’s language has no such item. Choose another.`)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Line' })).toHaveAttribute('aria-invalid', 'true')
    unmount()
    const probe = createMockApi({ signedInAs: 'contributor' })
    setup({ initial: { StoneText: { type: 'grapheme', id: C }, Line: { type: 'syllable', id: syllableId(probe, 'do') } }, readonly: true, role: 'contributor' })
    expect(await screen.findByText('do')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Line' })).not.toBeInTheDocument()
  })

  it('shows "No options" for a language with no syllables or sentences, and writes nothing (review of #114)', async () => {
    setup({
      prepare: (mock) => {
        mock.controls.db.syllables = mock.controls.db.syllables.filter((s) => s.languageCode !== 'en')
        mock.controls.db.sentences = mock.controls.db.sentences.filter((s) => s.languageCode !== 'en')
      },
    })
    const line = await picker('Line')
    await userEvent.click(line)
    expect(await screen.findByText('No options')).toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    expect(screen.getByText('Pick a syllable or sentence of the content’s language.')).toBeInTheDocument()
    await userEvent.type(line, 'ca')
    await userEvent.tab()
    expect(latest).not.toHaveProperty('Line')
    expect(line).toHaveValue('')
  })

  it('has no accessibility violations, with the syllables and sentences open', async () => {
    const { container } = setup()
    await userEvent.click(await picker('Line'))
    await screen.findByRole('listbox')
    expect(await axe(container)).toHaveNoViolations()
  })
})
