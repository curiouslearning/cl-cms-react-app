import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import type { Definition } from '@/shared/api'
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

  it('has no accessibility violations', async () => {
    const { container } = render(`/apps/${FTM}/schema`)
    await tree()
    expect(await axe(container)).toHaveNoViolations()
  })
})
