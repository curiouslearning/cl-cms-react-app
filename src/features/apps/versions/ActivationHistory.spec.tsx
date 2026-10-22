import { screen, within } from '@testing-library/react'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { SchemaVersionsPage } from '../components/SchemaVersionsPage'

const APP = PREVIEW_SEED_IDS.app

describe('ActivationHistory (spec 013, US8 scenario 5)', () => {
  it('lists each activation newest first: revision, version, previous revision, who and when', async () => {
    const mock = createMockApi({ signedInAs: 'admin', now: () => new Date('2026-10-22T09:00:00.000Z') })
    const moved = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    await mock.api.appContents.update(APP, PREVIEW_SEED_IDS.waiting, { data: moved.data, schemaRevision: 2 })
    await mock.api.schemas.activate(APP, 2)
    mock.controls.signInAs('contributor')
    renderRoute(<SchemaVersionsPage />, { path: '/apps/:id/schema/versions', url: `/apps/${APP}/schema/versions`, role: 'contributor', api: mock.api, controls: mock.controls })
    const items = within(await screen.findByRole('list', { name: 'Activations' })).getAllByRole('listitem').map((li) => li.textContent)
    expect(items).toEqual([
      expect.stringMatching(/^Revision 2 \(version 3\.0\.0\) activated 2026-10-22 .* by admin@curiouslearning\.org, replacing revision 1\.$/),
      expect.stringMatching(/^Revision 1 \(version 2\.1\.0\) activated .* by system, the first activation\.$/),
    ])
  })
})
