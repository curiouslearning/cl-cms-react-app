import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

import { readText } from '../model/uiText'
import { UiTextPage } from './UiTextPage'

const FILE = { 'common.cancel': 'Cancel', 'parent.ofGoalMin': ' of {goal} minutes', 'children.cancel': 'Cancel' }
const routes = [{ path: '/ui-text', element: <UiTextPage /> }]

/** The page for `language` as `role`, after an editor imported `FILE` (unless `imported` is false). */
async function render(language = 'en', role: Role = 'user', imported = true) {
  const mock = createMockApi({ signedInAs: 'user' })
  if (imported) await mock.api.uiTexts.importStrings(FILE)
  if (role !== 'user') {
    const signIn = mock.api.session.signIn
    if (signIn.kind !== 'mock') throw new Error('expected the mock sign-in')
    await signIn.signInAs(role)
  }
  return renderSection(routes, { url: '/ui-text', role, mock, language, picker: false })
}

const json = (value: unknown, name = 'en.json') => new File([JSON.stringify(value)], name, { type: 'application/json' })
const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)
const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map((cell) => cell.textContent)

describe('UiTextPage: English (Git Issue #43, piece 1)', () => {
  it('starts empty, previews the English file without saving, then imports it in the file’s order with the spaces kept', async () => {
    const user = userEvent.setup()
    const { api } = await render('en', 'user', false)
    expect(await screen.findByRole('heading', { level: 1, name: 'UI text' })).toBeInTheDocument()
    expect(await screen.findByText(/No UI text yet/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Import English file' }))
    const dialog = await screen.findByRole('dialog', { name: 'Import the English file' })
    expect(within(dialog).getByRole('button', { name: 'Import' })).toHaveAttribute('aria-disabled', 'true')
    await user.upload(within(dialog).getByLabelText('English file'), json(FILE))
    expect(await within(dialog).findByText('en.json: 3 strings')).toBeInTheDocument()
    expect(within(dialog).getByLabelText<HTMLInputElement>('English file').files?.[0]?.name).toBe('en.json')
    expect(within(dialog).getByText(/3 new, 0 changed, 0 unchanged/)).toBeInTheDocument()
    expect(within(within(dialog).getByRole('region', { name: 'New strings' })).getAllByRole('listitem')).toHaveLength(3)
    expect(await api.uiTexts.list('en')).toEqual([])

    await user.click(within(dialog).getByRole('button', { name: 'Import' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Imported: 3 new, 0 changed')).toBeInTheDocument()
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    expect(bodyRows().map(cells)).toEqual([
      ['common.cancel', 'Cancel', 'None', 'Edit'],
      ['parent.ofGoalMin', ' of {goal} minutes', 'None', 'Edit'],
      ['children.cancel', 'Cancel', 'None', 'Edit'],
    ])
    expect(screen.getByText('3 strings')).toBeInTheDocument()
  })

  it('says why a file can’t be imported, and imports nothing', async () => {
    const user = userEvent.setup()
    const { api } = await render('en', 'user', false)
    await user.click(await screen.findByRole('button', { name: 'Import English file' }))
    const dialog = await screen.findByRole('dialog', { name: 'Import the English file' })
    await user.upload(within(dialog).getByLabelText('English file'), new File(['not json'], 'en.json', { type: 'application/json' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This file isn’t JSON')
    await user.upload(within(dialog).getByLabelText('English file'), json({ 'common.cancel': '   ' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Text is required/)
    expect(within(dialog).getByRole('button', { name: 'Import' })).toHaveAttribute('aria-disabled', 'true')
    expect(await api.uiTexts.list('en')).toEqual([])
  })

  it('adds an English string by hand at the end of the list', async () => {
    const user = userEvent.setup()
    await render()
    await user.click(await screen.findByRole('button', { name: 'Add a string' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add an English string' })
    await user.type(within(dialog).getByLabelText('Key'), 'common.back')
    await user.type(within(dialog).getByLabelText('English'), 'Back')
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))
    expect(await within(dialog).findByRole('button', { name: 'Upload recording' })).toBeInTheDocument()
    // Git Issue 150: once saved, the dialog is the string's edit dialog: its title and its key as text.
    expect(dialog).toHaveAccessibleName('Edit the English string')
    expect(within(dialog).queryByLabelText('Key')).not.toBeInTheDocument()
    expect(within(dialog).getByText('common.back', { selector: 'code' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(bodyRows().map((row) => cells(row)[0])).toEqual(['common.cancel', 'parent.ofGoalMin', 'children.cancel', 'common.back']))
  })

  it('puts focus on the text field when a new string saved with Enter from its Key field takes that field away (Git Issue 150, US7.3, review)', async () => {
    const user = userEvent.setup()
    await render()
    await user.click(await screen.findByRole('button', { name: 'Add a string' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add an English string' })
    await user.type(within(dialog).getByLabelText('English'), 'Back')
    await user.type(within(dialog).getByLabelText('Key'), 'common.back{Enter}')
    expect(await within(dialog).findByRole('button', { name: 'Upload recording' })).toBeInTheDocument()
    await waitFor(() => expect(within(dialog).getByLabelText('English')).toHaveFocus())
  })

  it('has no accessibility violations, with the list and the import preview', async () => {
    const user = userEvent.setup()
    const { container } = await render()
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    expect(await axe(container)).toHaveNoViolations()
    await user.click(screen.getByRole('button', { name: 'Import English file' }))
    const dialog = await screen.findByRole('dialog', { name: 'Import the English file' })
    await user.upload(within(dialog).getByLabelText('English file'), json({ ...FILE, 'common.back': 'Back' }))
    await within(dialog).findByText(/1 new, 0 changed, 3 unchanged/)
    expect(await axe(document.body)).toHaveNoViolations()
  })
})

describe('UiTextPage: a translation (Git Issue #43, piece 1)', () => {
  it('shows each English string beside the language’s translation', async () => {
    await render('sw')
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    expect(screen.getByRole('columnheader', { name: 'Swahili' })).toBeInTheDocument()
    expect(cells(bodyRows()[1] as HTMLElement)).toEqual(['parent.ofGoalMin', ' of {goal} minutes', 'Not translated', 'Missing', 'None', 'Translate'])
    expect(screen.getByText('0 of 3 strings translated')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Import English file' })).not.toBeInTheDocument()
  })

  it('translates a string keeping its placeholder and spaces, then adds a recording to it', async () => {
    const user = userEvent.setup()
    await render('sw')
    await user.click(await screen.findByRole('button', { name: 'Translate parent.ofGoalMin' }))
    const dialog = await screen.findByRole('dialog', { name: 'Translate into Swahili' })
    expect(within(dialog).getByText('Keep {goal}: the app fills it in.')).toBeInTheDocument()
    expect(within(dialog).getByText('Save it first to add a recording.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Swahili'), ' ya dakika {{lengo}')
    await user.click(within(dialog).getByRole('button', { name: 'Save translation' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/must keep \{goal\}/)

    await user.clear(within(dialog).getByLabelText('Swahili'))
    await user.type(within(dialog).getByLabelText('Swahili'), ' ya dakika {{goal}')
    await user.click(within(dialog).getByRole('button', { name: 'Save translation' }))
    expect(await screen.findByText('Translation saved')).toBeInTheDocument()

    await user.upload(within(dialog).getByLabelText('Choose the recording of parent.ofGoalMin'), new File(['id3'], 'r.mp3', { type: 'audio/mpeg' }))
    expect(await screen.findByText('Recording saved')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Replace recording' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))

    await waitFor(() => expect(cells(bodyRows()[1] as HTMLElement)).toEqual(['parent.ofGoalMin', ' of {goal} minutes', ' ya dakika {goal}', 'Draft', 'Recorded', 'Edit']))
    expect(screen.getByText('1 of 3 strings translated')).toBeInTheDocument()
  })

  it('shows the API’s refusal when an English string with translations is deleted', async () => {
    const user = userEvent.setup()
    const { api } = await render()
    await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    await user.click(await screen.findByRole('button', { name: 'Edit common.cancel' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit the English string' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete string' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('"common.cancel" has 1 translation; delete it first')
  })
})

type MockApi = ReturnType<typeof createMockApi>['api']

interface Reviewed {
  readonly role?: Role
  readonly url?: string
  /** More changes before the page opens. */
  readonly then?: (api: MockApi) => Promise<unknown>
}

/** Swahili with common.cancel approved, parent.ofGoalMin a draft and children.cancel missing. */
async function renderReviewed({ role = 'user', url = '/ui-text', then }: Reviewed = {}) {
  const mock = createMockApi({ signedInAs: 'user' })
  await mock.api.uiTexts.importStrings(FILE)
  const cancel = await mock.api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
  await mock.api.uiTexts.approve(cancel.id)
  await mock.api.uiTexts.create({ languageCode: 'sw', uiKey: 'parent.ofGoalMin', text: ' ya dakika {goal}' })
  if (then) await then(mock.api)
  if (role !== 'user') {
    const signIn = mock.api.session.signIn
    if (signIn.kind !== 'mock') throw new Error('expected the mock sign-in')
    await signIn.signInAs(role)
  }
  return renderSection(routes, { url, role, mock, language: 'sw', picker: false })
}

const englishChanged = (api: MockApi) => api.uiTexts.importStrings({ ...FILE, 'common.cancel': 'Cancel it' })

describe('UiTextPage: review, audit and download (Git Issue #43, piece 2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows each translation’s state and filters the list by it', async () => {
    const user = userEvent.setup()
    await renderReviewed()
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    expect(bodyRows().map(cells)).toEqual([
      ['common.cancel', 'Cancel', 'Ghairi', 'Approved', 'None', 'Edit'],
      ['parent.ofGoalMin', ' of {goal} minutes', ' ya dakika {goal}', 'Draft', 'None', 'Edit'],
      ['children.cancel', 'Cancel', 'Not translated', 'Missing', 'None', 'Translate'],
    ])
    expect(screen.getByRole('button', { name: 'All (3)' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Draft (1)' }))
    await waitFor(() => expect(bodyRows().map((row) => cells(row)[0])).toEqual(['parent.ofGoalMin']))
    expect(screen.getByRole('button', { name: 'Draft (1)' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Out of date (0)' }))
    expect(await screen.findByText('No out of date strings in Swahili.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'All (3)' }))
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
  })

  it('approves a draft, once an edit to it is saved', async () => {
    const user = userEvent.setup()
    await renderReviewed()
    await user.click(await screen.findByRole('button', { name: 'Edit parent.ofGoalMin' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit the Swahili translation' })
    const review = within(dialog).getByRole('region', { name: 'Review' })
    expect(within(review).getByText('Draft')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Swahili'), '!')
    expect(within(review).getByRole('button', { name: 'Approve' })).toHaveAttribute('aria-disabled', 'true')
    expect(within(review).getByText('Save your change first, then approve it.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    await waitFor(() => expect(within(review).getByRole('button', { name: 'Approve' })).not.toHaveAttribute('aria-disabled'))

    await user.click(within(review).getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(within(review).getByText('Approved')).toBeInTheDocument())
    expect(within(review).getByText(/^Approved by /)).toBeInTheDocument()
    expect(within(review).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(cells(bodyRows()[1] as HTMLElement)).toEqual(['parent.ofGoalMin', ' of {goal} minutes', ' ya dakika {goal}!', 'Approved', 'None', 'Edit']))
  })

  it('shows an out-of-date translation with the English it was written for, and approves it as is', async () => {
    const user = userEvent.setup()
    await renderReviewed({ then: englishChanged })
    await waitFor(() => expect(cells(bodyRows()[0] as HTMLElement)).toEqual(['common.cancel', 'Cancel it', 'Ghairi', 'Out of date', 'None', 'Edit']))
    await user.click(screen.getByRole('button', { name: 'Edit common.cancel' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit the Swahili translation' })
    const review = within(dialog).getByRole('region', { name: 'Review' })
    expect(within(review).getByText('Out of date')).toBeInTheDocument()
    expect(within(review).getByText('It was written for the English')).toBeInTheDocument()
    expect(within(review).getByText('Cancel')).toBeInTheDocument()
    await user.click(within(review).getByRole('button', { name: 'Approve as is' }))
    await waitFor(() => expect(within(review).getByText('Approved')).toBeInTheDocument())
  })

  it('audits the languages and opens a language’s strings showing what needs work', async () => {
    const user = userEvent.setup()
    await renderReviewed({ url: '/ui-text?tab=audit' })
    expect(await screen.findByRole('tab', { name: 'Audit' })).toHaveAttribute('aria-selected', 'true')
    expect(cells(await screen.findByRole('row', { name: /Swahili/ }))).toEqual(['Swahili sw', '1', '1', '0', '1'])
    expect(screen.queryByRole('row', { name: /English/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show the 3 missing strings in Hindi' }))
    expect(await screen.findByRole('columnheader', { name: 'Hindi' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Strings' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('button', { name: 'Missing (3)' })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
  })

  it('shows every string again when another language is picked in the header', async () => {
    const user = userEvent.setup()
    await renderReviewed({ url: '/ui-text?show=missing' })
    expect(await screen.findByRole('button', { name: 'Missing (1)' })).toHaveAttribute('aria-pressed', 'true')

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Language' }), 'hi')
    expect(await screen.findByRole('columnheader', { name: 'Hindi' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'All (3)' })).toHaveAttribute('aria-pressed', 'true'))
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
  })

  it('downloads the language’s file for the app, for contributors too', async () => {
    const blobs: Blob[] = []
    const createObjectURL = jest.fn((blob: Blob) => {
      blobs.push(blob)
      return 'blob:ui-text'
    })
    Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() })
    const names: string[] = []
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    const user = userEvent.setup()
    await renderReviewed({ role: 'contributor' })
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    await user.click(screen.getByRole('button', { name: 'Download sw.json' }))
    await waitFor(() => expect(names).toEqual(['sw.json']))
    const blob = blobs[0]
    if (!blob) throw new Error('expected the file')
    expect(await readText(new File([blob], 'sw.json'))).toBe('{\n  "common.cancel": "Ghairi",\n  "parent.ofGoalMin": " of {goal} minutes",\n  "children.cancel": "Cancel"\n}\n')
  })

  it('has no accessibility violations on the states, the review and the audit', async () => {
    const user = userEvent.setup()
    const { container } = await renderReviewed({ then: englishChanged })
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    expect(await axe(container)).toHaveNoViolations()
    await user.click(screen.getByRole('button', { name: 'Edit common.cancel' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit the Swahili translation' })
    expect(await axe(document.body)).toHaveNoViolations()
    await user.click(within(dialog).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('tab', { name: 'Audit' }))
    await screen.findByRole('row', { name: /Swahili/ })
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('UiTextPage: contributors', () => {
  it('tells a contributor with no UI text that an editor imports it, not to import it themselves (Git Issue 150, US7)', async () => {
    const user = userEvent.setup()
    const { unmount } = await render('en', 'contributor', false)
    expect(await screen.findByText('No UI text yet. An editor imports the parent app’s English file (en.json) to add its strings.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Audit' }))
    expect(await screen.findByText('No English UI text yet. Once an editor imports the parent app’s English file, its strings can be translated here.')).toBeInTheDocument()
    unmount()
    await render('sw', 'contributor', false)
    expect(await screen.findByText('No English UI text yet. Once an editor imports the parent app’s English file, its strings can be translated here.')).toBeInTheDocument()
  })

  it('keeps the import route in the empty text for an editor, who has the Import button (Git Issue 150, US7)', async () => {
    await render('en', 'user', false)
    expect(await screen.findByText('No UI text yet. Import the parent app’s English file (en.json) to add its strings.')).toBeInTheDocument()
  })

  it('read the strings but get no import, add or edit buttons', async () => {
    await render('en', 'contributor')
    await waitFor(() => expect(bodyRows()).toHaveLength(3))
    expect(screen.getByText('Contributors have read-only access to UI text.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Import English file' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument()
    expect(cells(bodyRows()[0] as HTMLElement)).toEqual(['common.cancel', 'Cancel', 'None'])
  })
})
