import { screen, within } from '@testing-library/react'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { AppDetailPage } from './AppDetailPage'

const FTM = APP_SEED_IDS.ftm

/** The whole app page, so the card is checked where people see it. */
function render(role: Role, mock = createMockApi({ signedInAs: role })) {
  return renderRoute(<AppDetailPage />, { path: '/apps/:id', url: `/apps/${FTM}`, role, api: mock.api, controls: mock.controls })
}
const card = async () => within(await screen.findByRole('region', { name: 'Engine' }))

async function linkedMock(role: Role, engineSlug = 'feed-the-monster') {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.apps.update(FTM, { engineSlug })
  mock.controls.signInAs(role)
  return mock
}

describe('EngineLinkCard, read-only (spec 053, US1)', () => {
  it.each<Role>(['user', 'contributor'])('tells a %s which engine the app holds the schema of, with no controls (scenario 2)', async (role) => {
    render(role, await linkedMock(role))
    const engine = await card()
    expect(engine.getByText(/This app's active schema version is the gameplay data schema of the engine "feed-the-monster"\./)).toBeInTheDocument()
    expect(engine.queryByRole('combobox')).not.toBeInTheDocument()
    expect(engine.queryByRole('button')).not.toBeInTheDocument()
  })

  it('tells others that an unlinked app is linked by an admin (scenario 3)', async () => {
    render('user')
    const engine = await card()
    expect(engine.getByText('This app is not linked to an engine.')).toBeInTheDocument()
    expect(engine.getByText('An admin links it to its engine.')).toBeInTheDocument()
    expect(engine.queryByRole('combobox')).not.toBeInTheDocument()
  })
})
