import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderManifests } from '../test/renderManifests'

const editor = (name = 'Edit manifest') => screen.findByRole('region', { name })

describe('ManifestEditorPage (US4)', () => {
  it('opens a manifest by address with its fields and static URL', async () => {
    renderManifests({ url: '/manifests/mf-en', signedInAs: 'user' })
    const card = within(await editor())
    expect(card.getByLabelText('Name / title')).toHaveValue('English')
    expect(card.getByLabelText('Type')).toHaveValue('language')
    expect(card.getByLabelText('Language code')).toHaveValue('en')
    expect(card.getByLabelText('Enabled')).toHaveValue('true')
    expect(card.getByLabelText('Description / notes')).toHaveValue('Production catalogue for English.')
    expect(card.getByText('/api/manifests/mf-en')).toBeInTheDocument()
    expect(card.getByRole('link', { name: 'View JSON' })).toHaveAttribute('href', '/api/manifests/mf-en')
  })

  it('opens from the list and goes back', async () => {
    const { router } = renderManifests({ url: '/manifests', signedInAs: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'hindi-pilot' }))
    expect(router.state.location.pathname).toBe('/manifests/mf-hindi-pilot')
    await userEvent.click(within(await editor()).getByRole('link', { name: 'Back' }))
    expect(await screen.findByRole('region', { name: 'All manifests' })).toBeInTheDocument()
  })

  it('creates a language manifest, filling the names from the language', async () => {
    const { router, controls } = renderManifests({ url: '/manifests/new', signedInAs: 'user' })
    const card = within(await editor('New manifest'))
    await userEvent.type(card.getByLabelText('Name / title'), 'Hindi')
    await userEvent.selectOptions(card.getByLabelText('Type'), 'language')
    await userEvent.selectOptions(card.getByLabelText('Language code'), 'hi')
    expect(card.getByLabelText('Display name')).toHaveValue('Hindi')
    expect(card.getByLabelText('Native name')).toHaveValue('हिन्दी')
    await userEvent.click(card.getByRole('button', { name: 'Save manifest' }))
    expect(await screen.findByText('Manifest saved')).toBeInTheDocument()
    const created = controls.db.manifests.find((m) => m.name === 'Hindi')
    expect(created).toMatchObject({ type: 'language', langCode: 'hi', displayNameNative: 'हिन्दी' })
    // The app routes declaratively (T039): the move to the new address commits just after the toast.
    await waitFor(() => expect(router.state.location.pathname).toBe(`/manifests/${created?.id ?? ''}`))
    // Saving re-mounts the editor at its new address, so query afresh instead of holding the first match.
    await waitFor(() => expect(screen.getByRole('region', { name: 'Edit manifest' })).toBeInTheDocument())
  })

  it('does not offer retired languages, but keeps a manifest\'s own retired language as its current value (spec 017)', async () => {
    const created = renderManifests({ url: '/manifests/new', signedInAs: 'user' })
    const card = within(await editor('New manifest'))
    await userEvent.selectOptions(card.getByLabelText('Type'), 'language')
    const options = within(card.getByLabelText('Language code')).getAllByRole('option').map((o) => o.textContent)
    expect(options.some((o) => o?.includes('bn'))).toBe(false)
    expect(options.some((o) => o?.includes('zu'))).toBe(true)
    created.unmount()
    const retired = renderManifests({
      url: '/manifests/mf-en',
      signedInAs: 'user',
      beforeRender: ({ db }) => {
        const english = db.languages.find((l) => l.code === 'en')
        if (english) english.status = 'retired'
      },
    })
    const edit = within(await editor())
    const select = edit.getByLabelText('Language code')
    expect(select).toHaveValue('en')
    expect(within(select).getByRole('option', { name: 'English (en)' })).toBeInTheDocument()
    expect(within(select).getAllByRole('option').filter((o) => o.textContent?.includes('(en)'))).toHaveLength(1)
    retired.unmount()
  })

  it('shows the API refusal when the chosen language was retired meanwhile (409)', async () => {
    const { controls } = renderManifests({ url: '/manifests/new', signedInAs: 'user' })
    const card = within(await editor('New manifest'))
    await userEvent.type(card.getByLabelText('Name / title'), 'Hindi')
    await userEvent.selectOptions(card.getByLabelText('Type'), 'language')
    await userEvent.selectOptions(card.getByLabelText('Language code'), 'hi')
    const hindi = controls.db.languages.find((l) => l.code === 'hi')
    if (hindi) hindi.status = 'retired'
    await userEvent.click(card.getByRole('button', { name: 'Save manifest' }))
    expect(await card.findByRole('alert')).toHaveTextContent('Language "hi" is retired')
  })

  it('refuses to save without a name or a language', async () => {
    const { controls } = renderManifests({ url: '/manifests/new', signedInAs: 'user' })
    const card = within(await editor('New manifest'))
    await userEvent.click(card.getByRole('button', { name: 'Save manifest' }))
    expect(card.getByRole('alert')).toHaveTextContent('Name is required')
    await userEvent.type(card.getByLabelText('Name / title'), 'Zulu')
    await userEvent.selectOptions(card.getByLabelText('Type'), 'language')
    await userEvent.click(card.getByRole('button', { name: 'Save manifest' }))
    expect(card.getByRole('alert')).toHaveTextContent('Language manifests need a language code')
    expect(controls.db.manifests).toHaveLength(4)
  })

  it('asks to pick a language before showing the checklist', async () => {
    renderManifests({ url: '/manifests/new', signedInAs: 'user' })
    const card = within(await editor('New manifest'))
    await userEvent.selectOptions(card.getByLabelText('Type'), 'language')
    expect(screen.getByText('Pick a language code above, then the content checklist for that language appears here.')).toBeInTheDocument()
  })

  it('saves edits to an existing manifest', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'admin' })
    const card = within(await editor())
    await userEvent.selectOptions(card.getByLabelText('Enabled'), 'true')
    await userEvent.clear(card.getByLabelText('Description / notes'))
    await userEvent.type(card.getByLabelText('Description / notes'), 'Expanded pilot')
    await userEvent.click(card.getByRole('button', { name: 'Save manifest' }))
    expect(await screen.findByText('Manifest saved')).toBeInTheDocument()
    expect(controls.db.manifests.find((m) => m.id === 'mf-hindi-pilot')).toMatchObject({ enabled: true, description: 'Expanded pilot' })
  })

  it('deletes a manifest after confirmation', async () => {
    const { router, controls } = renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'user' })
    await userEvent.click(within(await editor()).getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete manifest "hindi-pilot"?' })
    expect(dialog).toHaveTextContent('Devices pointed at its URL will get a 404.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('region', { name: 'All manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
    expect(controls.db.manifests.some((m) => m.id === 'mf-hindi-pilot')).toBe(false)
  })

  it('makes the protected manifest read-only for everyone', async () => {
    renderManifests({ url: '/manifests/mf-all-development', signedInAs: 'admin' })
    const card = within(await editor())
    expect(card.getByText(/This manifest is protected/)).toBeInTheDocument()
    expect(card.getByLabelText('Name / title')).toBeDisabled()
    expect(card.queryByRole('button', { name: 'Save manifest' })).not.toBeInTheDocument()
    expect(card.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('is read-only for contributors, who cannot open /manifests/new', async () => {
    const { unmount } = renderManifests({ url: '/manifests/mf-en', signedInAs: 'contributor' })
    const card = within(await editor())
    expect(card.getByLabelText('Type')).toBeDisabled()
    expect(card.queryByRole('button', { name: 'Save manifest' })).not.toBeInTheDocument()
    expect(card.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    unmount()
    renderManifests({ url: '/manifests/new', signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
  })

  it('says when the manifest does not exist', async () => {
    renderManifests({ url: '/manifests/nope', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { name: 'Manifest not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to manifests' })).toHaveAttribute('href', '/manifests')
  })
})
