import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderManifests } from '../test/renderManifests'

const entries = () => screen.findByRole('region', { name: 'Content entries' })
const labels = async () =>
  within(await entries())
    .getAllByRole('listitem')
    .map((li) => li.getAttribute('aria-label'))
const save = () => userEvent.click(within(screen.getByRole('region', { name: 'Edit manifest' })).getByRole('button', { name: 'Save manifest' }))

describe('EntryList for "other" manifests (US4)', () => {
  it('lists entries in order with badges and resolved packs', async () => {
    renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'user' })
    expect(await labels()).toEqual(['1. feed-the-monster / hi', '2. story-reader / lost-kite / hi'])
    const second = within(screen.getByRole('listitem', { name: '2. story-reader / lost-kite / hi' }))
    expect(second.getByText('broken')).toBeInTheDocument()
    expect(second.getByText('Pinned version v3 of lang-hi is not stored')).toBeInTheDocument()
    const first = within(screen.getByRole('listitem', { name: '1. feed-the-monster / hi' }))
    expect(first.getByText('development', { selector: 'span' })).toBeInTheDocument()
  })

  it('adds, reorders and removes entries, then saves them', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'user' })
    await entries()
    const add = within(screen.getByRole('region', { name: 'Add content entry' }))
    await userEvent.selectOptions(add.getByLabelText('Content (engine / core / language pack)'), 'Word Garden / the-fox / Swahili')
    await userEvent.click(add.getByRole('button', { name: 'Add entry' }))
    await waitFor(async () => expect(await labels()).toHaveLength(3))

    await userEvent.click(screen.getByRole('button', { name: 'Move word-garden / the-fox / sw up' }))
    expect(await labels()).toEqual(['1. feed-the-monster / hi', '2. word-garden / the-fox / sw', '3. story-reader / lost-kite / hi'])
    await userEvent.click(screen.getByRole('button', { name: 'Remove story-reader / lost-kite / hi' }))
    expect(await labels()).toEqual(['1. feed-the-monster / hi', '2. word-garden / the-fox / sw'])
    expect(screen.getByRole('button', { name: 'Move feed-the-monster / hi up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move word-garden / the-fox / sw down' })).toBeDisabled()

    await save()
    expect(await screen.findByText('Manifest saved')).toBeInTheDocument()
    expect(controls.db.manifests.find((m) => m.id === 'mf-hindi-pilot')?.entries.map((e) => `${e.engineSlug}/${e.langCode}`)).toEqual([
      'feed-the-monster/hi',
      'word-garden/sw',
    ])
  })

  it('edits entry fields and keeps them until saved', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'user' })
    const item = within(await screen.findByRole('listitem', { name: '1. feed-the-monster / hi' }))
    await userEvent.type(item.getByLabelText('Title override'), 'Monster')
    await userEvent.selectOptions(item.getByLabelText('User type'), 'both')
    expect(controls.db.manifests.find((m) => m.id === 'mf-hindi-pilot')?.entries[0]?.title).toBeNull()
    await save()
    await waitFor(() =>
      expect(controls.db.manifests.find((m) => m.id === 'mf-hindi-pilot')?.entries[0]).toMatchObject({ title: 'Monster', userType: 'both' }),
    )
  })

  it('needs two confirmations to add development content', async () => {
    renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'user' })
    await entries()
    const add = within(screen.getByRole('region', { name: 'Add content entry' }))
    await userEvent.selectOptions(add.getByLabelText('Channel'), 'development')
    await userEvent.click(add.getByRole('button', { name: 'Add entry' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(await labels()).toHaveLength(2)

    await userEvent.click(add.getByRole('button', { name: 'Add entry' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Include development content' }))
    await waitFor(async () => expect(await labels()).toHaveLength(3))
  })

  it('needs two confirmations to switch an entry to development', async () => {
    renderManifests({ url: '/manifests/mf-hindi-pilot', signedInAs: 'user' })
    const item = within(await screen.findByRole('listitem', { name: '2. story-reader / lost-kite / hi' }))
    await userEvent.selectOptions(item.getByLabelText('Channel'), 'development')
    expect(await screen.findByRole('alertdialog', { name: 'Add development content?' })).toHaveTextContent('story-reader / lost-kite / hi')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(item.getByLabelText('Channel')).toHaveValue('production'))
  })

  it('shows the protected manifest read-only', async () => {
    renderManifests({ url: '/manifests/mf-all-development', signedInAs: 'admin' })
    const list = within(await entries())
    expect(list.getAllByRole('listitem')).toHaveLength(3)
    expect(list.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(list.getAllByLabelText('Channel')[0]).toBeDisabled()
    expect(screen.queryByRole('region', { name: 'Add content entry' })).not.toBeInTheDocument()
  })
})
