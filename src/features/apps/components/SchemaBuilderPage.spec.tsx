import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Definition, type DefinitionNode } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS, defaultSeed, legacyApp, WORD_GARDEN_PROBLEMS, WORD_GARDEN_SCHEMA } from '@/shared/api/mock/seed'
import { renderAppWithApi } from '@/app/test/renderApp'
import { renderRoute } from '@/test/render'

import { SchemaBuilderPage } from './SchemaBuilderPage'

const FTM = APP_SEED_IDS.ftm
const WG = APP_SEED_IDS.wordGarden
const tiny = (schemaVersion: string): Definition => ({
  format: 'cms-definition/1',
  schemaVersion,
  root: { type: 'object', fields: [{ key: 'only field', required: false, node: { type: 'string' } }] },
  definitions: {},
})

function render(url: string, mock = createMockApi({ signedInAs: 'admin' })) {
  return renderRoute(<SchemaBuilderPage />, { path: '/apps/:id/schema', url, role: 'admin', api: mock.api, controls: mock.controls })
}
const tree = async () => within(await screen.findByRole('list', { name: 'Schema fields' }))

describe('SchemaBuilderPage (spec 013, US1; research R18)', () => {
  it('opens the latest version’s definition as a tree and says which revision it is (scenario 1)', async () => {
    render(`/apps/${FTM}/schema`)
    const rows = await tree()
    expect(rows.getByRole('button', { name: /^Levels/ })).toBeInTheDocument()
    expect(rows.getByRole('button', { name: /^stone/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Schema of Feed The Monster' })).toBeInTheDocument()
    expect(screen.getByText(/^Editing from revision 1 \(version 2\.1\.0\)/)).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('Latest')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to app' })).toHaveAttribute('href', `/apps/${FTM}`)
  })

  it('opens the latest revision even when it is not active, and an older one with ?from=N', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.schemas.save(FTM, { definition: tiny('3.0.0'), baseRevision: 1 })
    const view = render(`/apps/${FTM}/schema`, mock)
    expect((await tree()).getByRole('button', { name: /^only field/ })).toBeInTheDocument()
    expect(screen.getByText('Not active')).toBeInTheDocument()
    view.unmount()
    render(`/apps/${FTM}/schema?from=1`, mock)
    expect((await tree()).getByRole('button', { name: /^Levels/ })).toBeInTheDocument()
    expect(screen.getByText(/the latest is revision 2 \(version 3\.0\.0\), which changes are compared with/)).toBeInTheDocument()
  })

  it('starts an app without a version from an empty document (edge case)', async () => {
    const seed = defaultSeed()
    seed.apps.push(legacyApp(WG, 'Word Garden (legacy)', WORD_GARDEN_SCHEMA, WORD_GARDEN_PROBLEMS, '2026-09-29T10:00:00.000Z'))
    render(`/apps/${WG}/schema`, createMockApi({ signedInAs: 'admin', seed }))
    const rows = await tree()
    expect(rows.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText(/has no schema version yet/)).toBeInTheDocument()
  })

  it('says an app without a schema has none yet, starts empty and offers Import (contract v5.1 §10)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const blank = await mock.api.apps.create({ name: 'Blank', url: 'https://blank.example.org/' })
    render(`/apps/${blank.id}/schema`, mock)
    expect((await tree()).getAllByRole('listitem')).toHaveLength(1)
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent('This app has no schema yet: build its first version here, or import a JSON Schema.')
    await userEvent.click(within(note).getByRole('button', { name: 'Import a JSON Schema' }))
    expect(await screen.findByRole('dialog', { name: 'Import a JSON Schema' })).toBeInTheDocument()
  })

  it('opens Import at once from ?import=1', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const blank = await mock.api.apps.create({ name: 'Blank', url: 'https://blank.example.org/' })
    render(`/apps/${blank.id}/schema?import=1`, mock)
    expect(await screen.findByRole('dialog', { name: 'Import a JSON Schema' })).toBeInTheDocument()
  })

  it('says when the app does not exist', async () => {
    render('/apps/40000000-0000-4000-8000-000000000999/schema')
    expect(await screen.findByText(/not found|doesn’t exist|does not exist/i)).toBeInTheDocument()
  })

  it('shows the server’s FTM 2.1.0 warnings at their rows and in the summary, strong ones marked (scenarios 7, 8; SC-002)', async () => {
    render(`/apps/${FTM}/schema`)
    expect(await screen.findByText('Checked: 0 errors, 11 warnings. Ready to save.')).toBeInTheDocument()
    const summary = within(screen.getByRole('region', { name: 'Problems' }))
    const entries = summary.getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(entries.filter((t) => t.startsWith('Warning:'))).toHaveLength(8)
    expect(entries.filter((t) => t.startsWith('Strong warning:'))).toHaveLength(3)
    const rows = await tree()
    // `Puzzles` (/definitions/level/fields/1/node) has a NESTING_DEEP and a NESTED_OBJECT_LISTS.
    expect(rows.getByRole('button', { name: /^Puzzles.*1 strong warning.*1 warning/ })).toBeInTheDocument()
    // `stone` is used by targetstones and foilstones: one NESTING_DEEP at each place.
    expect(rows.getByRole('button', { name: /^stone.*2 warnings/ })).toBeInTheDocument()
  })

  it('selects a problem’s row from the summary, showing the row’s problems with its settings', async () => {
    render(`/apps/${FTM}/schema`)
    await screen.findByText(/^Checked:/)
    const summary = within(screen.getByRole('region', { name: 'Problems' }))
    await userEvent.click(summary.getAllByRole('button', { name: /^Strong warning:.*\/Levels\/\[\]\/Puzzles$/ })[0] ?? document.body)
    const puzzles = (await tree()).getByRole('button', { name: /^Puzzles/ })
    expect(puzzles).toHaveAttribute('aria-pressed', 'true')
    expect(puzzles).toHaveFocus()
    expect(within(screen.getByRole('list', { name: 'Problems here' })).getAllByRole('listitem')).toHaveLength(2)
  })

  it('says "Checking…" after an edit until its check answers, and refuses depth 9 (scenarios 7, 8; SC-003)', async () => {
    const deep = (levels: number): DefinitionNode => {
      let node: DefinitionNode = { type: 'string' }
      for (let i = 0; i < levels; i += 1) node = { type: 'object', fields: [{ key: 'child', required: false, node }] }
      return node
    }
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.schemas.save(FTM, { definition: { ...tiny('3.0.0'), root: { type: 'object', fields: [{ key: 'a', required: false, node: deep(7) }] } }, baseRevision: 1 })
    render(`/apps/${FTM}/schema`, mock)
    expect(await screen.findByText(/^Checked: 0 errors/)).toBeInTheDocument()
    const rows = await tree()
    const deepest = rows.getAllByRole('button', { name: /^Add field to "child"/ }).at(-1)
    if (!deepest) throw new Error('no deepest object')
    // The innermost object is at depth 8; a new object field inside it is at depth 9.
    await userEvent.click(deepest)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'Object')
    expect(screen.getByText('Checking…')).toBeInTheDocument()
    expect(await screen.findByText(/^Checked: 1 error, .* Fix the errors before saving\.$/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Problems' })).getByText('Nested 9 levels deep: at most 8 levels are allowed.')).toBeInTheDocument()
  })

  it('says when the check fails, with Retry (scenario 10)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const check = jest.spyOn(mock.api.schemas, 'check').mockRejectedValueOnce(new Error('The server is down.'))
    render(`/apps/${FTM}/schema`, mock)
    expect(await screen.findByRole('alert')).toHaveTextContent('The check failed: The server is down. Saving waits for a successful check.')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText(/^Checked:/)).toBeInTheDocument()
    await waitFor(() => expect(check).toHaveBeenCalledTimes(2))
  })

  it('previews the content form from the latest check and follows the edits (scenario 9)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.schemas.save(FTM, { definition: tiny('3.0.0'), baseRevision: 1 })
    render(`/apps/${FTM}/schema`, mock)
    const preview = within(await screen.findByRole('region', { name: 'Preview of the content form' }))
    expect(await preview.findByRole('textbox', { name: 'only field' })).toBeInTheDocument()
    expect(preview.getByText('What editors will see. Nothing typed here is saved.')).toBeInTheDocument()
    await userEvent.click((await tree()).getByRole('button', { name: 'Add field to Document' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Player name')
    expect(await preview.findByRole('textbox', { name: 'Player name' })).toBeInTheDocument()
    // A definition with an error keeps the last good preview, saying so.
    await userEvent.type(screen.getByRole('textbox', { name: 'Pattern' }), '(a+)+')
    expect(await preview.findByText(/^Showing the last schema without errors/)).toBeInTheDocument()
    expect(preview.getByRole('textbox', { name: 'Player name' })).toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = render(`/apps/${FTM}/schema`)
    await tree()
    expect(await axe(container)).toHaveNoViolations()
  })
})

const named = (schemaVersion: string, required = false): Definition => ({
  format: 'cms-definition/1',
  schemaVersion,
  root: { type: 'object', fields: [{ key: 'name', required, node: { type: 'string' } }] },
  definitions: {},
})

/** FTM with revision 2 = `named('3.0.0')`, latest and not active. */
async function setupSave() {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.schemas.save(FTM, { definition: named('3.0.0'), baseRevision: 1 })
  const save = jest.spyOn(mock.api.schemas, 'save')
  const view = renderRoute(<SchemaBuilderPage />, { path: '/apps/:id/schema', url: `/apps/${FTM}/schema`, role: 'admin', api: mock.api, controls: mock.controls })
  await screen.findByText(/^Checked:/)
  return { mock, save, view }
}
const versionField = () => screen.getByRole('textbox', { name: 'Schema version' })
const panel = () => within(screen.getByRole('region', { name: 'Version' }))
const fieldsList = () => within(screen.getByRole('list', { name: 'Schema fields' }))
/** Makes `name` required: a breaking change (major). */
async function makeRequired() {
  await userEvent.click(fieldsList().getByRole('button', { name: /^name/ }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Required' }))
  await panel().findByText(/^Major: breaking changes/)
  await screen.findByText(/^Checked:/)
}

describe('SchemaBuilderPage: versions and saving (spec 013, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('pre-fills the suggested version, shows the bump and lists breaking changes at their rows (scenario 1)', async () => {
    await setupSave()
    expect(versionField()).toHaveValue('3.0.0')
    expect(panel().getByText(/^No change since the latest version\. Suggested: 3\.0\.0 \(latest: 3\.0\.0\)\./)).toBeInTheDocument()
    await makeRequired()
    expect(versionField()).toHaveValue('4.0.0')
    const change = panel().getByRole('button', { name: /is now required\. \/name/ })
    await userEvent.click(fieldsList().getByRole('button', { name: /^Document/ }))
    await userEvent.click(change)
    expect(fieldsList().getByRole('button', { name: /^name/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('keeps a typed version and offers the suggestion in one action (scenario 2)', async () => {
    await setupSave()
    await userEvent.clear(versionField())
    await userEvent.type(versionField(), '3.5.0')
    await makeRequired()
    expect(versionField()).toHaveValue('3.5.0')
    // 3.5.0 is a minor bump for a breaking change: the server's warning shows next to the version (scenario 8).
    expect(await panel().findByText(/is a minor version after 3\.0\.0/)).toBeInTheDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Use suggested 4.0.0' }))
    expect(versionField()).toHaveValue('4.0.0')
  })

  it('saves with the latest revision as base and says the version is not active yet (scenario 3)', async () => {
    const { save, mock } = await setupSave()
    await makeRequired()
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText('Revision 3 (version 4.0.0) saved. It is not active yet.')).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith(FTM, { definition: named('4.0.0', true), baseRevision: 2 })
    expect(panel().getByRole('link', { name: 'Open revision 3 to activate it' })).toHaveAttribute('href', `/apps/${FTM}/schema/versions/3`)
    expect(screen.getByText(/^Editing from revision 3 \(version 4\.0\.0\)/)).toBeInTheDocument()
    await expect(mock.api.schemas.active(FTM)).resolves.toMatchObject({ revision: 1 })
  })

  it('saves a version that understates the change, its warning shown next to the version (scenario 8)', async () => {
    const { save } = await setupSave()
    await userEvent.clear(versionField())
    await userEvent.type(versionField(), '3.5.0')
    await makeRequired()
    expect(await panel().findByText(/is a minor version after 3\.0\.0/)).toBeInTheDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText('Revision 3 (version 3.5.0) saved. It is not active yet.')).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith(FTM, { definition: named('3.5.0', true), baseRevision: 2 })
  })

  it('starts from an older revision with ?from=N and still saves with the latest revision as base (scenario 11)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.schemas.save(FTM, { definition: named('3.0.0'), baseRevision: 1 })
    const save = jest.spyOn(mock.api.schemas, 'save')
    render(`/apps/${FTM}/schema?from=1`, mock)
    expect((await tree()).getByRole('button', { name: /^Levels/ })).toBeInTheDocument()
    await screen.findByText(/^Checked:/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText(/^Revision 3 \(version .+\) saved\. It is not active yet\.$/)).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith(FTM, expect.objectContaining({ baseRevision: 2 }))
  })

  it('says nothing changed when the definition and version equal the latest (scenario 4)', async () => {
    await setupSave()
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText('Nothing changed: revision 2 (version 3.0.0) is still the latest.')).toBeInTheDocument()
  })

  it('explains a taken version and a version not greater than the latest, offering the suggestion (scenario 5)', async () => {
    await setupSave()
    await makeRequired()
    await userEvent.clear(versionField())
    await userEvent.type(versionField(), '2.1.0')
    await screen.findByText(/^Checked:/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText('Version 2.1.0 is already used by revision 1. Choose another version.')).toBeInTheDocument()
    await userEvent.clear(versionField())
    await userEvent.type(versionField(), '2.5.0')
    await screen.findByText(/^Checked:/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText(/^The version must be greater than the latest version, 3\.0\.0\./)).toBeInTheDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Use 4.0.0' }))
    expect(versionField()).toHaveValue('4.0.0')
  })

  it('offers "Keep my edits" or "Load revision N" when another admin saved meanwhile (scenario 6)', async () => {
    const { mock } = await setupSave()
    await makeRequired()
    await mock.api.schemas.save(FTM, { definition: named('3.1.0'), baseRevision: 2 })
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await screen.findByText('Another admin saved revision 3 while you were editing. Nothing was saved.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Keep my edits' }))
    expect(screen.getByText(/^Your edits now build on revision 3/)).toBeInTheDocument()
    await screen.findByText(/^Checked:/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText(/^Revision 4 \(version 4\.0\.0\) saved\./)).toBeInTheDocument()
  })

  it('loads the other admin’s revision after confirming, discarding the edits (scenario 6)', async () => {
    const { mock } = await setupSave()
    await makeRequired()
    await mock.api.schemas.save(FTM, { definition: { ...named('3.1.0'), root: { type: 'object', fields: [] } }, baseRevision: 2 })
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Load revision 3' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Load' }))
    expect(await panel().findByText('Loaded revision 3 (version 3.1.0); your edits were discarded.')).toBeInTheDocument()
    expect(fieldsList().queryByRole('button', { name: /^name/ })).not.toBeInTheDocument()
  })

  it('shows the errors of a refused definition (422) like a check’s (scenario 7)', async () => {
    const { save } = await setupSave()
    const problem = { code: 'KEY_DUPLICATE', severity: 'error', message: 'Two fields are named "name".', at: '/root/fields/0' }
    save.mockRejectedValueOnce(
      new ApiError('Invalid', 422, { code: 'SCHEMA_DEFINITION_INVALID', details: { errors: [problem], warnings: [], versionSuggestion: null } }),
    )
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText('The server refused the definition: fix the errors listed below.')).toBeInTheDocument()
    expect(within(panel().getByRole('list', { name: 'Refused because' })).getByText('Two fields are named "name".')).toBeInTheDocument()
  })

  it('does not save while the latest check has errors or is out (FR-003)', async () => {
    const { save } = await setupSave()
    await userEvent.click(fieldsList().getByRole('button', { name: /^name/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Pattern' }), '(a+)+')
    expect(panel().getByRole('button', { name: 'Save version' })).toHaveAttribute('aria-disabled', 'true')
    await screen.findByText(/^Checked: 1 error/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(save).not.toHaveBeenCalled()
    expect(panel().getByText('Saving waits for a check without errors.')).toBeInTheDocument()
  })

  it('asks before leaving with unsaved edits (US1 scenario 12)', async () => {
    await setupSave()
    await makeRequired()
    await userEvent.click(screen.getByRole('link', { name: 'Back to app' }))
    const dialog = within(await screen.findByRole('alertdialog'))
    expect(dialog.getByText('Your edits to the schema are not saved.')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('list', { name: 'Schema fields' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Back to app' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }))
    expect(await screen.findByRole('status', { name: 'Current location' })).toHaveTextContent(`/apps/${FTM}`)
  })

  it('asks before the sidebar leaves unsaved edits, as its own link does (spec 077, US2)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.schemas.save(FTM, { definition: named('3.0.0'), baseRevision: 1 })
    renderAppWithApi(mock.api, { url: `/apps/${FTM}/schema` })
    await screen.findByText(/^Checked:/)
    await makeRequired()
    const sections = within(screen.getByRole('navigation', { name: 'Sections' }))
    await userEvent.click(sections.getByRole('link', { name: 'Languages' }))
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Discard your changes?' }))
    expect(dialog.getByText('Your edits to the schema are not saved.')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('list', { name: 'Schema fields' })).toBeInTheDocument()
    await userEvent.click(sections.getByRole('link', { name: 'Languages' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
  })
})

describe('SchemaBuilderPage: the schema a game upload proposed (Git Issue 119)', () => {
  const note = async () => within(await screen.findByRole('note', { name: 'Proposed schema' }))
  type Mock = ReturnType<typeof createMockApi>
  const seededUpload = (mock: Mock) => mock.controls.db.schemaProposals[0]?.contentItemId
  /** A newer engine upload replaces the stored proposal while the page is open. */
  const newerUpload = (mock: Mock) => {
    const [stored] = mock.controls.db.schemaProposals
    if (!stored) throw new Error('no seeded proposal')
    mock.controls.db.schemaProposals = [{ ...stored, contentItemId: 'a-newer-upload', definition: { ...stored.definition, schemaVersion: '2.3.0' } }]
  }
  const newerArrived = 'A newer game upload proposed a schema since this one was opened, so nothing was dismissed. The newer proposal is shown.'

  it('names the proposal and offers to open or dismiss it; no note without one, or when it cannot be read', async () => {
    const view = render(`/apps/${FTM}/schema`)
    const proposal = await note()
    expect(proposal.getByText(/^A game upload proposed a schema: version 2\.2\.0, uploaded by editor@curiouslearning\.org on /)).toBeInTheDocument()
    expect(proposal.getByText('2026-09-28 10:00')).toBeInTheDocument()
    expect(proposal.getByRole('button', { name: 'Open the proposal' })).toBeInTheDocument()
    expect(proposal.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument()
    view.unmount()
    const failing = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(failing.api.schemas, 'proposal').mockRejectedValue(new ApiError('boom', 500))
    render(`/apps/${FTM}/schema`, failing)
    await tree()
    expect(screen.queryByRole('note', { name: 'Proposed schema' })).toBeNull()
  })

  it('opens the proposal in the builder, saves it as an upload import, then dismisses it', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const save = jest.spyOn(mock.api.schemas, 'save')
    const dismiss = jest.spyOn(mock.api.schemas, 'dismissProposal')
    const upload = seededUpload(mock)
    render(`/apps/${FTM}/schema`, mock)
    await userEvent.click((await note()).getByRole('button', { name: 'Open the proposal' }))
    expect(await screen.findByText('Opened the proposal from the game upload. Review it, then save a version.')).toBeInTheDocument()
    expect(versionField()).toHaveValue('2.2.0')
    expect((await note()).getByText('It is open in the builder: saving a version dismisses it.')).toBeInTheDocument()
    await screen.findByText(/^Checked:/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText(/^Revision 2 \(version 2\.2\.0\) saved\./)).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith(FTM, expect.objectContaining({ baseRevision: 1, importedFrom: { source: 'import-upload' } }))
    await waitFor(() => expect(screen.queryByRole('note', { name: 'Proposed schema' })).toBeNull())
    expect(dismiss).toHaveBeenCalledWith(FTM, upload)
  })

  it('says when the saved proposal could not be dismissed, keeping the note', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.schemas, 'dismissProposal').mockRejectedValue(new ApiError('Server down', 503))
    render(`/apps/${FTM}/schema`, mock)
    await userEvent.click((await note()).getByRole('button', { name: 'Open the proposal' }))
    await screen.findByText(/^Checked:/)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await (await note()).findByRole('alert')).toHaveTextContent('The version was saved, but the proposal could not be dismissed: Server down')
  })

  it('keeps a newer upload’s proposal when Dismiss finds it replaced, says so and shows it', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const dismiss = jest.spyOn(mock.api.schemas, 'dismissProposal')
    render(`/apps/${FTM}/schema`, mock)
    const upload = seededUpload(mock)
    await note()
    newerUpload(mock)
    await userEvent.click((await note()).getByRole('button', { name: 'Dismiss' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Dismiss the proposed schema?' })).getByRole('button', { name: 'Dismiss' }))
    expect(await (await note()).findByText(newerArrived)).toBeInTheDocument()
    expect((await note()).getByText(/^A game upload proposed a schema: version 2\.3\.0,/)).toBeInTheDocument()
    expect(dismiss).toHaveBeenCalledWith(FTM, upload)
    await expect(mock.api.schemas.proposal(FTM)).resolves.toMatchObject({ contentItemId: 'a-newer-upload' })
  })

  it('keeps a newer upload’s proposal after saving the one opened, says so and shows it', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    render(`/apps/${FTM}/schema`, mock)
    await userEvent.click((await note()).getByRole('button', { name: 'Open the proposal' }))
    await screen.findByText(/^Checked:/)
    newerUpload(mock)
    await userEvent.click(panel().getByRole('button', { name: 'Save version' }))
    expect(await panel().findByText(/^Revision 2 \(version 2\.2\.0\) saved\./)).toBeInTheDocument()
    expect(await (await note()).findByText(newerArrived)).toBeInTheDocument()
    expect((await note()).getByText(/^A game upload proposed a schema: version 2\.3\.0,/)).toBeInTheDocument()
    expect((await note()).getByRole('button', { name: 'Open the proposal' })).toBeInTheDocument()
    await expect(mock.api.schemas.proposal(FTM)).resolves.toMatchObject({ contentItemId: 'a-newer-upload' })
  })

  it('dismisses the proposal after confirming; cancelling sends nothing', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const dismiss = jest.spyOn(mock.api.schemas, 'dismissProposal')
    render(`/apps/${FTM}/schema`, mock)
    await userEvent.click((await note()).getByRole('button', { name: 'Dismiss' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Dismiss the proposed schema?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(dismiss).not.toHaveBeenCalled()
    await userEvent.click((await note()).getByRole('button', { name: 'Dismiss' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Dismiss the proposed schema?' })).getByRole('button', { name: 'Dismiss' }))
    await waitFor(() => expect(screen.queryByRole('note', { name: 'Proposed schema' })).toBeNull())
    await expect(mock.api.schemas.proposal(FTM)).resolves.toBeNull()
    // The Dismiss button went with the note: focus moves to the builder's heading, which stays.
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Schema of Feed The Monster' })).toHaveFocus())
  })

  it('has no axe violations with the proposal note', async () => {
    const { container } = render(`/apps/${FTM}/schema`)
    await note()
    await tree()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says why a dismissal was refused', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.schemas, 'dismissProposal').mockRejectedValue(new ApiError('Not found', 404))
    render(`/apps/${FTM}/schema`, mock)
    await userEvent.click((await note()).getByRole('button', { name: 'Dismiss' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Dismiss the proposed schema?' })).getByRole('button', { name: 'Dismiss' }))
    expect(await (await note()).findByRole('alert')).toHaveTextContent("Couldn't dismiss the proposal: Not found")
  })
})

