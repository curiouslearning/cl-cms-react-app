import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import type { Definition, Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { SchemaVersionsPage } from './SchemaVersionsPage'

const FTM = APP_SEED_IDS.ftm
const tiny: Definition = { format: 'cms-definition/1', schemaVersion: '3.0.0', root: { type: 'object', fields: [] }, definitions: {} }

async function render(role: Role = 'user') {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.schemas.save(FTM, { definition: tiny, baseRevision: 1 })
  mock.controls.signInAs(role)
  return renderRoute(<SchemaVersionsPage />, { path: '/apps/:id/schema/versions', url: `/apps/${FTM}/schema/versions`, role, api: mock.api, controls: mock.controls })
}

describe('SchemaVersionsPage (spec 013, US2 scenario 9)', () => {
  it('lists every version newest first with revision, version, source, author, content counts and badges', async () => {
    await render()
    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['Revision 2', '3.0.0Latest', 'Built in the CMS', expect.stringMatching(/ by admin@curiouslearning\.org$/), '0', '1'],
      ['Revision 1', '2.1.0Active', 'Imported from the stored schema', expect.stringMatching(/ by system$/), '1', '0'],
    ])
    expect(within(table).getByRole('link', { name: 'Revision 2, version 3.0.0' })).toHaveAttribute('href', `/apps/${FTM}/schema/versions/2`)
  })

  it('offers admins the builder, and everyone the way back', async () => {
    await render('admin')
    expect(await screen.findByRole('link', { name: 'Edit schema' })).toHaveAttribute('href', `/apps/${FTM}/schema`)
    expect(screen.getByRole('link', { name: 'Back to app' })).toHaveAttribute('href', `/apps/${FTM}`)
  })

  it('offers contributors no builder', async () => {
    await render('contributor')
    await screen.findByRole('table')
    expect(screen.queryByRole('link', { name: 'Edit schema' })).not.toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = await render()
    await screen.findByRole('table')
    expect(await axe(container)).toHaveNoViolations()
  })
})
