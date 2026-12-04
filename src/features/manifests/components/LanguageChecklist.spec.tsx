import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderManifests } from '../test/renderManifests'
import { defaultSeed } from '@/shared/api/mock/seed'

const checklist = (lang: string) => screen.findByRole('region', { name: `Content for ${lang}` })
const itemFor = (label: string) => {
  const li = screen.getByRole('checkbox', { name: label }).closest('li')
  if (!li) throw new Error(`no row ${label}`)
  return within(li)
}

describe('LanguageChecklist (US4)', () => {
  it('lists the content of the manifest language with inclusion, badges and packs', async () => {
    renderManifests({ url: '/manifests/mf-en', signedInAs: 'user' })
    const list = within(await checklist('en'))
    expect(list.getByRole('heading', { name: 'Content for en (3 included)' })).toBeInTheDocument()
    expect(list.getAllByRole('checkbox').map((c) => [c.getAttribute('aria-label') ?? c.closest('label')?.textContent, (c as HTMLInputElement).checked])).toEqual([
      ['Feed The Monster', true],
      ['Sight Words', false],
      ['Story Reader / The Lost Kite', true],
      ['Word Garden / The Big Tree', false],
      ['Word Garden / The Fox', true],
    ])
    expect(itemFor('Word Garden / The Fox').getByText(/core v1 .* · book-the-fox v1 .* · lang-en v1/)).toBeInTheDocument()
    expect(itemFor('Word Garden / The Fox').getByText('production')).toBeInTheDocument()
  })

  it('saves straight away when a row is ticked or unticked', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-sw', signedInAs: 'user' })
    await checklist('sw')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Word Garden / The Fox' }))
    await waitFor(() => expect(controls.db.manifests.find((m) => m.id === 'mf-sw')?.entries).toHaveLength(2))
    expect(await screen.findByRole('heading', { name: 'Content for sw (2 included)' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Feed The Monster' }))
    await waitFor(() => expect(controls.db.manifests.find((m) => m.id === 'mf-sw')?.entries.map((e) => e.engineSlug)).toEqual(['word-garden']))
  })

  it('remembers the settings of an unticked row while the editor is open', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-en', signedInAs: 'user' })
    await checklist('en')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Story Reader / The Lost Kite' }))
    await waitFor(() => expect(controls.db.manifests.find((m) => m.id === 'mf-en')?.entries).toHaveLength(2))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Story Reader / The Lost Kite' }))
    await waitFor(() =>
      expect(controls.db.manifests.find((m) => m.id === 'mf-en')?.entries.find((e) => e.engineSlug === 'story-reader')).toMatchObject({
        pinnedVersion: 1,
        title: 'The Lost Kite',
      }),
    )
  })

  it('edits a row: title override, user type, pinned version and cacheable', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-en', signedInAs: 'user' })
    await checklist('en')
    await userEvent.click(itemFor('Feed The Monster').getByRole('button', { name: 'Edit settings for Feed The Monster' }))
    const row = itemFor('Feed The Monster')
    await userEvent.type(row.getByLabelText('Title override'), 'Monster Words')
    await userEvent.selectOptions(row.getByLabelText('User type'), 'parent')
    const pin = row.getByLabelText('Pinned lang version')
    expect(within(pin).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'track latest',
      'v2 (development) — New level 12 audio',
      'v1 (production)',
    ])
    await userEvent.selectOptions(pin, '1')
    await userEvent.selectOptions(row.getByLabelText('Cacheable'), 'false')
    await userEvent.click(row.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(controls.db.manifests.find((m) => m.id === 'mf-en')?.entries[0]).toMatchObject({
        title: 'Monster Words',
        userType: 'parent',
        pinnedVersion: 1,
        cacheable: false,
      }),
    )
  })

  it('needs two confirmations to switch a row to development', async () => {
    const { controls } = renderManifests({ url: '/manifests/mf-en', signedInAs: 'user' })
    await checklist('en')
    const channelOf = () => controls.db.manifests.find((m) => m.id === 'mf-en')?.entries[0]?.channel
    await userEvent.click(itemFor('Feed The Monster').getByRole('button', { name: 'Edit settings for Feed The Monster' }))
    const row = itemFor('Feed The Monster')

    await userEvent.selectOptions(row.getByLabelText('Channel'), 'development')
    await userEvent.click(row.getByRole('button', { name: 'Save' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Add development content?' })).getByRole('button', { name: 'Continue' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Second confirmation required' })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(row.getByLabelText('Channel')).toHaveValue('production'))
    expect(channelOf()).toBe('production')

    await userEvent.selectOptions(row.getByLabelText('Channel'), 'development')
    await userEvent.click(row.getByRole('button', { name: 'Save' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Include development content' }))
    await waitFor(() => expect(channelOf()).toBe('development'))
  })

  it('keeps entries missing from the inventory visible, flags them and shows missing pinned versions', async () => {
    const seed = defaultSeed()
    const sw = seed.manifests.find((m) => m.id === 'mf-sw')
    if (!sw) throw new Error('seed changed')
    seed.manifests = seed.manifests.map((m) =>
      m.id === 'mf-sw'
        ? {
            ...m,
            entries: [
              { ...sw.entries[0], engineSlug: 'feed-the-monster', bookSlug: null, langCode: 'sw', channel: 'production', pinnedVersion: 7, title: null, userType: null, cacheable: true },
              { engineSlug: 'retired-game', bookSlug: null, langCode: 'sw', channel: 'production', pinnedVersion: null, title: null, userType: null, cacheable: true },
            ],
          }
        : m,
    )
    renderManifests({ url: '/manifests/mf-sw', signedInAs: 'user', seed })
    await checklist('sw')
    const orphan = itemFor('retired-game (not in inventory)')
    expect(orphan.getByRole('checkbox')).toBeChecked()
    expect(orphan.getByText('broken').closest('[title]')).toHaveAttribute('title', expect.stringContaining('Unknown engine "retired-game"'))

    const ftm = itemFor('Feed The Monster')
    expect(ftm.getByText('Pinned version v7 of lang-sw is not stored')).toBeInTheDocument()
    await userEvent.click(ftm.getByRole('button', { name: 'Edit settings for Feed The Monster' }))
    expect(ftm.getByLabelText('Pinned lang version')).toHaveDisplayValue('v7 (missing!)')
  })

  it('is read-only for contributors', async () => {
    renderManifests({ url: '/manifests/mf-en', signedInAs: 'contributor' })
    const list = within(await checklist('en'))
    for (const box of list.getAllByRole('checkbox')) expect(box).toBeDisabled()
    expect(list.queryByRole('button', { name: /Edit settings/ })).not.toBeInTheDocument()
  })
})
