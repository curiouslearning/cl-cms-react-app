import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import ftmContentSchema from '@/shared/api/mock/fixtures/ftm-content-schema.json'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { SchemaBuilderPage } from '../components/SchemaBuilderPage'

const WG = APP_SEED_IDS.wordGarden
const FTM = APP_SEED_IDS.ftm
const json = (value: unknown, name = 'schema.json') => new File([typeof value === 'string' ? value : JSON.stringify(value)], name, { type: 'application/json' })

function render(appId: string = WG, mock = createMockApi({ signedInAs: 'admin' })) {
  renderRoute(<SchemaBuilderPage />, { path: '/apps/:id/schema', url: `/apps/${appId}/schema`, role: 'admin', api: mock.api, controls: mock.controls })
  return mock
}
const tree = () => within(screen.getByRole('list', { name: 'Schema fields' }))
/** The tree once the dialog has closed (the page is hidden from assistive technology while it is open). */
const treeAfterDialog = async () => within(await screen.findByRole('list', { name: 'Schema fields' }))
const dialog = async () => within(await screen.findByRole('dialog', { name: 'Import a JSON Schema' }))
async function openImport() {
  await screen.findByRole('list', { name: 'Schema fields' })
  await userEvent.click(screen.getAllByRole('button', { name: 'Import' })[0] ?? document.body)
  return dialog()
}

// Every flow here drives a heavy MUI dialog on top of the schema builder: the slowest takes about 10 s on an idle
// machine, so the file gets 30 s instead of the 15 s default to survive a loaded one.
jest.setTimeout(30_000)

describe('ImportDialog (spec 013, US3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('says an app needs an import, with the server’s reasons, and offers Import (scenario 6)', async () => {
    render()
    const note = await screen.findByRole('note')
    expect(note).toHaveTextContent('This app needs an import')
    expect(note).toHaveTextContent('The definition "node" uses itself')
    await userEvent.click(within(note).getByRole('button', { name: 'Import a JSON Schema' }))
    expect(await dialog()).toBeTruthy()
  })

  it('imports an uploaded file into the builder and saves it with importedFrom (scenarios 1, 5)', async () => {
    const mock = render()
    const save = jest.spyOn(mock.api.schemas, 'save')
    const d = await openImport()
    await userEvent.upload(d.getByLabelText('JSON Schema file'), json(ftmContentSchema, 'ftm.json'))
    expect(await d.findByText('Chosen: ftm.json')).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Import' }))
    expect(await (await treeAfterDialog()).findByRole('button', { name: /^Levels/ })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Schema version' })).toHaveValue('2.1.0')
    expect(screen.getByText(/^Imported from the file/)).toBeInTheDocument()
    await screen.findByText(/^Checked:/)
    await userEvent.click(screen.getByRole('button', { name: 'Save version' }))
    expect(await screen.findByText('Revision 1 (version 2.1.0) saved. It is the active version.')).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith(WG, expect.objectContaining({ baseRevision: null, importedFrom: { source: 'import-upload' } }))
  })

  it('lists the import’s own notes, such as dropped annotations and fragments kept as is (scenario 1)', async () => {
    render()
    const d = await openImport()
    const schema = {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      'x-schema-version': '1.0.0',
      type: 'object',
      additionalProperties: false,
      properties: { email: { type: 'string', format: 'email', examples: ['a@b.org'] } },
    }
    await userEvent.upload(d.getByLabelText('JSON Schema file'), json(schema))
    await d.findByText('Chosen: schema.json')
    await userEvent.click(d.getByRole('button', { name: 'Import' }))
    const notes = within(await screen.findByRole('list', { name: 'Import notes' }))
    expect(notes.getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(notes.getAllByText(/^Warning:/).length).toBeGreaterThan(0)
  })

  it('fetches the schema once from the app URL, showing the address first (scenarios 2, 5)', async () => {
    const fetchSchema = jest.fn(() => structuredClone(ftmContentSchema))
    const mock = render(WG, createMockApi({ signedInAs: 'admin', fetchSchema }))
    const save = jest.spyOn(mock.api.schemas, 'save')
    const d = await openImport()
    await userEvent.click(d.getByRole('radio', { name: 'Fetch once from the app URL' }))
    expect(d.getByText('The server fetches https://wg.example.org/content-schema.json once now; the CMS doesn’t fetch it again.')).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Import' }))
    expect(await (await treeAfterDialog()).findByRole('button', { name: /^Levels/ })).toBeInTheDocument()
    expect(fetchSchema).toHaveBeenCalledTimes(1)
    await screen.findByText(/^Checked:/)
    await userEvent.click(screen.getByRole('button', { name: 'Save version' }))
    await screen.findByText(/saved\. It is the active version\./)
    expect(save).toHaveBeenCalledWith(WG, expect.objectContaining({ importedFrom: { source: 'import-app-url', sourceUrl: 'https://wg.example.org/content-schema.json' } }))
  })

  it('asks before replacing unsaved edits, and keeps them when cancelled (scenario 3)', async () => {
    render(FTM)
    await screen.findByText(/^Checked:/)
    await userEvent.click(tree().getByRole('button', { name: 'Add field to Document' }))
    const d = await openImport()
    await userEvent.upload(d.getByLabelText('JSON Schema file'), json({ $schema: 'https://json-schema.org/draft/2020-12/schema', 'x-schema-version': '9.0.0', type: 'object', additionalProperties: false, properties: { only: { type: 'string' } } }))
    await userEvent.click(d.getByRole('button', { name: 'Import' }))
    const confirm = within(await screen.findByRole('alertdialog'))
    await userEvent.click(confirm.getByRole('button', { name: 'Cancel' }))
    const rows = await treeAfterDialog()
    expect(rows.getByRole('button', { name: /^Levels/ })).toBeInTheDocument()
    expect(rows.queryByRole('button', { name: /^only/ })).not.toBeInTheDocument()
  })

  it.each([
    ['isn’t JSON', '{ nope', /^The file isn't valid JSON: /],
    ['isn’t an object', [1, 2], /^The schema must be a JSON object\.$/],
  ])('refuses a file that %s in the browser (scenario 4)', async (_, content, message) => {
    const mock = render()
    const importSchema = jest.spyOn(mock.api.schemas, 'importSchema')
    const d = await openImport()
    await userEvent.upload(d.getByLabelText('JSON Schema file'), json(content))
    expect(await d.findByText(message)).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Import' }))
    expect(importSchema).not.toHaveBeenCalled()
  })

  it('shows the server’s refusal and keeps the builder’s definition (scenario 4)', async () => {
    render()
    const d = await openImport()
    await userEvent.upload(d.getByLabelText('JSON Schema file'), json({ type: 'string' }))
    await userEvent.click(d.getByRole('button', { name: 'Import' }))
    expect(await d.findByText(/^The schema can't be imported:/)).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Cancel' }))
    expect((await treeAfterDialog()).getAllByRole('listitem')).toHaveLength(1)
  })

  it('has no accessibility violations with the dialog open', async () => {
    render()
    await openImport()
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
