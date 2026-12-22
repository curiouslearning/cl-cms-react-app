import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS, unlinkedSeed } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { AppDetailPage } from './AppDetailPage'

const FTM = APP_SEED_IDS.ftm

/** The whole app page, so the card is checked where people see it. */
function render(role: Role, mock = createMockApi({ signedInAs: role, seed: unlinkedSeed() })) {
  return renderRoute(<AppDetailPage />, { path: '/apps/:id', url: `/apps/${FTM}`, role, api: mock.api, controls: mock.controls })
}
const card = async () => within(await screen.findByRole('region', { name: 'Engine' }))

async function linkedMock(role: Role, engineSlug = 'feed-the-monster') {
  const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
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

  it.each<Role>(['user', 'contributor'])('tells a %s that an unlinked app is linked by an admin, with no controls (scenario 3)', async (role) => {
    render(role)
    const engine = await card()
    expect(engine.getByText('This app is not linked to an engine.')).toBeInTheDocument()
    expect(engine.getByText('An admin links it to its engine.')).toBeInTheDocument()
    expect(engine.queryByRole('combobox')).not.toBeInTheDocument()
    expect(engine.queryByRole('button')).not.toBeInTheDocument()
  })
})

const picker = async () => (await card()).findByRole('combobox', { name: 'Engine' })
const save = () => screen.getByRole('button', { name: 'Save engine' })

describe('EngineLinkCard, linking (spec 053, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('links an unlinked app without asking, toasts and shows the link (scenario 1)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const { container } = render('admin', mock)
    const select = await picker()
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Not linked',
      'Feed The Monster (feed-the-monster)',
      'Sight Words (sight-words)',
      'Story Reader (story-reader)',
      'Word Garden (word-garden)',
    ])
    expect(select).toHaveValue('')
    expect(save()).toHaveAttribute('aria-disabled', 'true')
    expect(save()).toHaveAccessibleDescription('Pick another engine to save.')
    expect(await axe(container)).toHaveNoViolations()

    await userEvent.selectOptions(select, 'feed-the-monster')
    expect(save()).not.toHaveAttribute('aria-disabled')
    await userEvent.click(save())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await screen.findByText('App "Feed The Monster" linked to the engine "feed-the-monster"')).toBeInTheDocument()
    expect((await card()).getByText(/gameplay data schema of the engine "feed-the-monster"\./)).toBeInTheDocument()
    expect((await mock.api.apps.get(FTM)).engineSlug).toBe('feed-the-monster')
    expect(save()).toHaveAttribute('aria-disabled', 'true')
  })

  it('lists an engine another app holds with that app\'s name, and it cannot be picked (scenario 2)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const other = await mock.api.apps.create({ name: 'Other game', url: 'https://other.example.org/' })
    await mock.api.apps.update(other.id, { engineSlug: 'sight-words' })
    render('admin', mock)
    const held = within(await picker()).getByRole('option', { name: 'Sight Words (sight-words) — linked to Other game' })
    expect(held).toBeDisabled()
  })

  it('says which app took the engine meanwhile, with a link to it, and reloads the picker (scenario 3)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const other = await mock.api.apps.create({ name: 'Other game', url: 'https://other.example.org/' })
    render('admin', mock)
    const select = await picker()
    await mock.api.apps.update(other.id, { engineSlug: 'feed-the-monster' })
    await userEvent.selectOptions(select, 'feed-the-monster')
    await userEvent.click(save())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The engine "feed-the-monster" is already linked to the app "Other game".')
    expect(within(alert).getByRole('link', { name: 'Open Other game' })).toHaveAttribute('href', `/apps/${other.id}`)
    expect(await within(select).findByRole('option', { name: 'Feed The Monster (feed-the-monster) — linked to Other game' })).toBeDisabled()
    // The pick goes back to the current link, since the refused engine can no longer be picked.
    expect(select).toHaveValue('')
    expect(save()).toHaveAttribute('aria-disabled', 'true')
    expect((await card()).getByText('This app is not linked to an engine.')).toBeInTheDocument()
    expect((await mock.api.apps.get(FTM)).engineSlug).toBeNull()
  })

  it('keeps saying which app took the engine when reloading the picker then fails', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const other = await mock.api.apps.create({ name: 'Other game', url: 'https://other.example.org/' })
    render('admin', mock)
    const select = await picker()
    await mock.api.apps.update(other.id, { engineSlug: 'feed-the-monster' })
    jest.spyOn(mock.api.content, 'engines').mockRejectedValueOnce(new ApiError('Server down', 500))
    await userEvent.selectOptions(select, 'feed-the-monster')
    await userEvent.click(save())
    const engine = await card()
    expect(await engine.findByText("Couldn't load the engines: Server down")).toBeInTheDocument()
    expect(engine.getByText(/The engine "feed-the-monster" is already linked to the app "Other game"\./)).toBeInTheDocument()
    expect(engine.getByRole('link', { name: 'Open Other game' })).toHaveAttribute('href', `/apps/${other.id}`)
  })

  it('shows any other refusal as the server\'s message, changing nothing (scenario 4)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    jest.spyOn(mock.api.apps, 'update').mockRejectedValueOnce(new ApiError('Unknown engine "story-reader"', 400, { code: 'VALIDATION_ERROR' }))
    render('admin', mock)
    await userEvent.selectOptions(await picker(), 'story-reader')
    await userEvent.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent('Unknown engine "story-reader"')
    expect((await card()).getByText('This app is not linked to an engine.')).toBeInTheDocument()
    // A new pick clears the old refusal.
    await userEvent.selectOptions(await picker(), 'sight-words')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says when the engines cannot be loaded, with a retry, and still shows the link (scenario 5)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    jest.spyOn(mock.api.content, 'engines').mockRejectedValueOnce(new ApiError('Server down', 500))
    render('admin', mock)
    const engine = await card()
    expect(await engine.findByRole('alert')).toHaveTextContent("Couldn't load the engines: Server down")
    expect(engine.getByText('This app is not linked to an engine.')).toBeInTheDocument()
    await userEvent.click(engine.getByRole('button', { name: 'Try again to load the engines' }))
    expect(await picker()).toBeInTheDocument()
  })

  it('says "Saving…", locks the picker and sends one request however often Save is pressed (edge case)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    const update = mock.api.apps.update.bind(mock.api.apps)
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const spy = jest.spyOn(mock.api.apps, 'update').mockImplementation(async (id, patch) => {
      await gate
      return update(id, patch)
    })
    render('admin', mock)
    const select = await picker()
    await userEvent.selectOptions(select, 'feed-the-monster')
    await userEvent.click(save())
    const busy = screen.getByRole('button', { name: 'Saving…' })
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    expect(select).toBeDisabled()
    await userEvent.click(busy)
    release()
    expect(await screen.findByText('App "Feed The Monster" linked to the engine "feed-the-monster"')).toBeInTheDocument()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('says there is nothing to link to while no engine is uploaded', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    jest.spyOn(mock.api.content, 'engines').mockResolvedValue([])
    render('admin', mock)
    expect(await (await card()).findByText('No engine has been uploaded yet, so there is nothing to link.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Engine' })).not.toBeInTheDocument()
  })
})

describe('EngineLinkCard, changing the link (spec 053, US3)', () => {
  const STAY = 'The engine "feed-the-monster" will have no gameplay data schema until an app is linked to it. The schema versions and contents stay with this app.'

  it('moves the link to another engine after a confirmation (scenario 1)', async () => {
    const mock = await linkedMock('admin')
    const { container } = render('admin', mock)
    const select = await picker()
    expect(select).toHaveValue('feed-the-monster')
    await userEvent.selectOptions(select, 'sight-words')
    await userEvent.click(save())
    const dialog = await screen.findByRole('alertdialog', { name: 'Move "Feed The Monster" to the engine "sight-words"?' })
    expect(dialog).toHaveTextContent(STAY)
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }))
    expect(await screen.findByText('App "Feed The Monster" moved to the engine "sight-words"')).toBeInTheDocument()
    expect((await mock.api.apps.get(FTM)).engineSlug).toBe('sight-words')
  })

  it('changes nothing when the move is cancelled (scenario 1)', async () => {
    const mock = await linkedMock('admin')
    render('admin', mock)
    await userEvent.selectOptions(await picker(), 'sight-words')
    await userEvent.click(save())
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect((await mock.api.apps.get(FTM)).engineSlug).toBe('feed-the-monster')
    expect((await card()).getByText(/of the engine "feed-the-monster"\./)).toBeInTheDocument()
  })

  it('unlinks after a confirmation, and the engine is free again (scenario 2)', async () => {
    const mock = await linkedMock('admin')
    render('admin', mock)
    await userEvent.selectOptions(await picker(), 'Not linked')
    await userEvent.click(save())
    const dialog = await screen.findByRole('alertdialog', { name: 'Unlink "Feed The Monster" from the engine "feed-the-monster"?' })
    expect(dialog).toHaveTextContent(STAY)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Unlink' }))
    expect(await screen.findByText('App "Feed The Monster" unlinked from the engine "feed-the-monster"')).toBeInTheDocument()
    expect((await card()).getByText('This app is not linked to an engine.')).toBeInTheDocument()
    expect((await mock.api.apps.list()).every((a) => a.engineSlug === null)).toBe(true)
  })

  it('offers no save while the pick is the current link (scenario 3)', async () => {
    render('admin', await linkedMock('admin'))
    await picker()
    expect(save()).toHaveAttribute('aria-disabled', 'true')
    expect(save()).toHaveAccessibleDescription('Pick another engine to save.')
    await userEvent.click(save())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
