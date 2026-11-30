import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { InventoryPage } from './InventoryPage'

const render = (role: 'user' | 'contributor' = 'user') => renderRoute(<InventoryPage />, { path: '/inventory', role })

describe('InventoryPage (US3)', () => {
  it('groups content by engine, sorted by title, with slug and count', async () => {
    render()
    const groups = await screen.findAllByRole('group')
    const summaries = groups
      .filter((g) => g.parentElement?.closest('details') === null)
      .map((g) => [...(g.querySelector('summary')?.querySelectorAll(':scope > span') ?? [])].map((el) => el.textContent).join(' '))
    expect(summaries).toEqual([
      'Feed The Monster feed-the-monster · 5 lang',
      'Sight Words sight-words · 1 lang',
      'Story Reader story-reader · 1 core',
      'Word Garden word-garden · 2 core',
    ])
  })

  it('marks every engine and book as expandable with a chevron that turns when it opens (QA MUI-4, T035)', async () => {
    render()
    const groups = await screen.findAllByRole('group')
    // The <summary> row's decorative chevron: points right when closed, down when open.
    const chevron = (group: HTMLElement) => group.querySelector(':scope > summary > svg[aria-hidden="true"]')
    const turn = (group: HTMLElement) => {
      const icon = chevron(group)
      return icon ? getComputedStyle(icon).transform || 'none' : 'missing'
    }
    for (const group of groups) expect(chevron(group)).not.toBeNull()

    const engine = groups.find((g) => g.parentElement?.closest('details') === null && g.textContent?.startsWith('Word Garden'))
    const book = groups.find((g): g is HTMLDetailsElement => g instanceof HTMLDetailsElement && g.parentElement?.closest('details') !== null && !g.open)
    if (!engine || !book) throw new Error('expected an open engine and a closed book')
    expect(turn(engine)).toBe('rotate(90deg)')
    expect(turn(book)).toBe('none')

    const summary = book.querySelector(':scope > summary')
    if (!(summary instanceof HTMLElement)) throw new Error('no summary')
    await userEvent.click(summary)
    expect(book.open).toBe(true)
    expect(turn(book)).toBe('rotate(90deg)')
  })

  it('lists engine runtimes, then cores with their packs, with version and size', async () => {
    render()
    const wg = within(await screen.findByRole('list', { name: 'Word Garden content' }))
    const items = wg.getAllByRole('listitem').map((li) => li.firstElementChild?.textContent?.replace(/\s+/g, ' ').trim())
    expect(items[0]).toBe('Engine runtime v1 9.0 MB goes live on next Publish')
    const fox = within(screen.getByRole('list', { name: 'The Fox content' }))
    const labels = fox.getAllByRole('listitem').map((li) => li.firstElementChild?.textContent?.trim().split(' v')[0])
    expect(labels).toEqual(['Core pack', 'English', 'Swahili'])
    expect(fox.getByText('1.2 MB')).toBeInTheDocument()
  })

  it('shows version notes under an item', async () => {
    render('contributor')
    expect(await screen.findByText('Faster boot on low-end devices')).toBeInTheDocument()
  })

  it('shows "No content yet." for an empty inventory', async () => {
    const seed = defaultSeed()
    seed.items = []
    const { api, controls } = createMockApi({ seed, signedInAs: 'user' })
    renderRoute(<InventoryPage />, { path: '/inventory', api, controls, requireSession: true })
    expect(await screen.findByText('No content yet.')).toBeInTheDocument()
  })

  it('gives contributors no actions on a version', async () => {
    render('contributor')
    const list = within(await screen.findByRole('list', { name: 'Sight Words content' }))
    expect(list.queryByRole('button', { name: /promote|demote|notes|delete/i })).not.toBeInTheDocument()
  })
})

describe('InventoryPage for Manifest v2 (spec 023, US2)', () => {
  const lines = (list: HTMLElement) =>
    within(list)
      .getAllByRole('listitem')
      .map((li) => li.firstElementChild?.textContent?.replace(/\s+/g, ' ').trim() ?? '')

  it.each(['user', 'contributor'] as const)('shows no promote/demote and no development/production for %s (FR-004, FR-005)', async (role) => {
    render(role)
    await screen.findByRole('list', { name: 'Feed The Monster content' })
    expect(screen.queryByRole('button', { name: /promote|demote/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/^(development|production)$/)).not.toBeInTheDocument()
    expect(screen.queryByText(/development|production/)).not.toBeInTheDocument()
  })

  it('marks only the newest version of a slot "goes live on next Publish" (FR-006)', async () => {
    render()
    const ftm = lines(await screen.findByRole('list', { name: 'Feed The Monster content' }))
    expect(ftm.filter((l) => l.startsWith('Engine runtime'))).toEqual([
      'Engine runtime v2 18.3 MB goes live on next Publish',
      'Engine runtime v1 18.0 MB',
    ])
    const english = ftm.filter((l) => l.startsWith('English'))
    expect(english).toEqual([expect.stringMatching(/^English v2 .* goes live on next Publish$/), expect.not.stringContaining('goes live')])
  })

  it('marks a slot with one version (FR-006)', async () => {
    render()
    const sight = lines(await screen.findByRole('list', { name: 'Sight Words content' }))
    expect(sight.every((l) => l.endsWith('goes live on next Publish'))).toBe(true)
  })
})
