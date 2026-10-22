import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Definition, DefinitionNode } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS, defaultSeed, legacyApp, WORD_GARDEN_PROBLEMS, WORD_GARDEN_SCHEMA } from '@/shared/api/mock/seed'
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
