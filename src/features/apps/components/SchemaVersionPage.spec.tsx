import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import type { Definition, Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { SchemaVersionPage } from './SchemaVersionPage'

const FTM = APP_SEED_IDS.ftm
const required: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '3.0.0',
  root: { type: 'object', fields: [{ key: 'title', required: true, node: { type: 'string', title: 'Game title' } }] },
  definitions: {},
}

async function render(revision: string, role: Role = 'user') {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.schemas.save(FTM, { definition: required, baseRevision: 1 })
  mock.controls.signInAs(role)
  return renderRoute(<SchemaVersionPage />, { path: '/apps/:id/schema/versions/:revision', url: `/apps/${FTM}/schema/versions/${revision}`, role, api: mock.api, controls: mock.controls })
}
const fact = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent

describe('SchemaVersionPage (spec 013, US2 scenario 10)', () => {
  it('shows the version’s facts, its changes and warnings, the read-only tree and both compiled schemas', async () => {
    await render('2')
    expect(await screen.findByRole('heading', { level: 2, name: 'Feed The Monster: revision 2 (version 3.0.0)' })).toBeInTheDocument()
    expect(fact('Source')).toBe('Built in the CMS')
    expect(fact('Compared with')).toBe('2.1.0 (major)')
    expect(fact('Contents without one')).toBe('1')
    const changes = within(screen.getByRole('region', { name: 'Changes and warnings when saved' }))
    expect(changes.getAllByText(/^Breaking: /).length).toBeGreaterThan(1)
    const tree = within(screen.getByRole('list', { name: 'Schema fields' }))
    expect(tree.getByRole('button', { name: /^title/ })).toBeInTheDocument()
    expect(tree.queryByRole('button', { name: /^Move/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Type' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Authoring schema of revision 2' })).toHaveTextContent('"x-schema-version": "3.0.0"')
    expect(screen.getByRole('region', { name: 'Public schema of revision 2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download public schema' })).toBeInTheDocument()
  })

  it('shows the saved warnings of the FTM import', async () => {
    await render('1')
    const warnings = within(await screen.findByRole('list', { name: 'Warnings' }))
    expect(warnings.getAllByRole('listitem')).toHaveLength(11)
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('lets admins start the builder from this revision', async () => {
    await render('1', 'admin')
    expect(await screen.findByRole('link', { name: 'Start from this revision' })).toHaveAttribute('href', `/apps/${FTM}/schema?from=1`)
  })

  it('says when the revision does not exist', async () => {
    await render('9')
    expect(await screen.findByRole('heading', { name: 'Version not found' })).toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = await render('2')
    await screen.findByRole('list', { name: 'Schema fields' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
