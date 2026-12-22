import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import userEvent from '@testing-library/user-event'

import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { InventoryPage } from './InventoryPage'

/** A version line's visible text: without its buttons ("Delete this version") and hidden descriptions, whitespace collapsed. */
const lineText = (li: HTMLElement): string => {
  const row = li.firstElementChild?.cloneNode(true)
  if (!(row instanceof HTMLElement)) return ''
  for (const element of row.querySelectorAll('button, [hidden]')) element.remove()
  return (row.textContent ?? '').replace(/\s+/g, ' ').trim()
}

const render = (role: 'user' | 'contributor' = 'user') => renderRoute(<InventoryPage />, { path: '/inventory', role })

describe('InventoryPage (US3)', () => {
  it.each(['user', 'contributor'] as const)('has no "Asset requirements" button for a %s: that page is retired (Git Issue #75)', async (role) => {
    render(role)
    await screen.findAllByRole('group')
    expect(screen.queryByRole('link', { name: 'Asset requirements' })).not.toBeInTheDocument()
  })

  it('groups content by engine, sorted by title, with slug and count', async () => {
    render()
    const groups = await screen.findAllByRole('group')
    const summaries = groups
      .filter((g) => g.parentElement?.closest('details') === null)
      .map((g) => [...(g.querySelector('summary')?.querySelectorAll(':scope > span') ?? [])].map((el) => el.textContent).join(' '))
    expect(summaries).toEqual([
      'Feed The Monster feed-the-monster · 4 lang',
      'Sight Words sight-words · 1 lang',
      'Story Reader story-reader · 1 core',
      'Word Garden word-garden · 2 core',
    ])
  })

  it('counts a book\'s languages once each in its "core · <n> lang" line, however many versions (Git Issue 150, US3.2, review)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await api.uploads.uploadLanguagePack({ engineSlug: 'word-garden', langCode: 'en', bookSlug: 'the-fox', versionNotes: '', file: new File(['zip'], 'fox-en.zip'), icon: new File(['png'], 'icon.png') })
    renderRoute(<InventoryPage />, { path: '/inventory', role: 'user', api, controls })
    const fox = (await screen.findByRole('list', { name: 'The Fox content', hidden: true })).closest('details')
    // English v1 and v2, Swahili v1: two languages.
    expect(fox?.querySelector(':scope > summary')?.textContent).toBe('The Fox core · 2 lang')
  })

  it('gives no two version or preview buttons the same name, across every game (Git Issue 150, US6.3, review)', async () => {
    render()
    await screen.findByRole('list', { name: 'Word Garden content' })
    const names = screen
      .getAllByRole('button', { name: /^(Delete this version, |Add version notes for |Edit version notes for |Preview )/, hidden: true })
      .map((button) => button.getAttribute('aria-label'))
    expect(names.length).toBeGreaterThan(20)
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([])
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
    const items = wg.getAllByRole('listitem').map((li) => lineText(li))
    expect(items[0]).toBe('Engine runtime v1 9.0 MB Pinned by English and Swahili')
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
    expect(list.queryByRole('button', { name: /notes|delete/i })).not.toBeInTheDocument()
  })
})

describe('InventoryPage: the manifests that pin each version (Git Issue 148, US2)', () => {
  const lines = (list: HTMLElement) =>
    within(list)
      .getAllByRole('listitem')
      .map((li) => lineText(li))

  it('names the manifests that pin a version, with every one in the tooltip, and marks nothing on a version none pins', async () => {
    render('contributor')
    const ftm = lines(await screen.findByRole('list', { name: 'Feed The Monster content' }))
    expect(ftm.filter((l) => l.startsWith('Engine runtime'))).toEqual([
      'Engine runtime v2 18.3 MB Pinned by English, Haitian Creole, Hindi and 1 more',
      'Engine runtime v1 18.0 MB',
    ])
    expect(ftm.filter((l) => l.startsWith('English'))).toEqual([expect.stringMatching(/^English v2 .* Pinned by English$/), expect.stringMatching(/^English v1 \S+ \S+$/)])
    // A badge that names every manifest has its sentence as a tooltip (English v2).
    const list = within(screen.getByRole('list', { name: 'Feed The Monster content' }))
    expect(list.getByTitle('The manifests that pin this version: English')).toHaveTextContent('Pinned by English')
    expect(screen.queryByText(/goes live/)).not.toBeInTheDocument()
  })

  it('shows every manifest of a badge that names only three in a tooltip on hover and keyboard focus, and as its description (review)', async () => {
    render('contributor')
    const ftm = within(await screen.findByRole('list', { name: 'Feed The Monster content' }))
    const full = 'The manifests that pin this version: English, Haitian Creole, Hindi and Swahili'
    const badge = ftm.getByText('Pinned by English, Haitian Creole, Hindi and 1 more').closest<HTMLElement>('[tabindex="0"]')
    if (!badge) throw new Error('the badge is not focusable')
    expect(badge).toHaveAccessibleDescription(full)
    // Described once: the full sentence is hidden from the reading order, so it isn't read twice.
    expect(document.getElementById(badge.getAttribute('aria-describedby') ?? '')).toHaveAttribute('hidden')
    await userEvent.hover(badge)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(full)
    await userEvent.unhover(badge)
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    await userEvent.keyboard('{Shift}')
    act(() => badge.focus())
    expect(await screen.findByRole('tooltip')).toHaveTextContent(full)
  })

  it('marks the version a manifest pins, not the newest (US2.2)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const english = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    if (!english) throw new Error('no English manifest')
    await api.gameManifests.pin(english.id, 'feed-the-monster', 'lang', 'item-003', english.version)
    renderRoute(<InventoryPage />, { path: '/inventory', role: 'user', api, controls })
    const ftm = lines(await screen.findByRole('list', { name: 'Feed The Monster content' }))
    expect(ftm.filter((l) => l.startsWith('English'))).toEqual([expect.stringMatching(/^English v2 \S+ \S+$/), expect.stringMatching(/^English v1 .* Pinned by English$/)])
  })
})

describe('InventoryPage: offline switch per engine (spec 023, US3)', () => {
  it('shows the switch next to the orientation control, from the engine (scenario 1)', async () => {
    render()
    const toggle = await screen.findByRole('switch', { name: 'Can be played offline for Word Garden' })
    expect(toggle).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Can be played offline for Sight Words' })).not.toBeChecked()
    const engine = toggle.closest('details')
    expect(engine && within(engine).getByRole('combobox', { name: 'Screen orientation for Word Garden' })).toBeInTheDocument()
  })

  it('saves it with a toast (scenario 2)', async () => {
    const { controls } = render()
    await userEvent.click(await screen.findByRole('switch', { name: 'Can be played offline for Word Garden' }))
    expect(await screen.findByText('Word Garden can no longer be played offline')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Can be played offline for Word Garden' })).not.toBeChecked()
    expect(controls.db.engines.find((e) => e.slug === 'word-garden')?.cacheable).toBe(false)
    await userEvent.click(screen.getByRole('switch', { name: 'Can be played offline for Sight Words' }))
    expect(await screen.findByText('Sight Words can now be played offline')).toBeInTheDocument()
  })

  it('shows the saved value when the page is opened again (scenario 2, T014)', async () => {
    const first = render()
    await userEvent.click(await screen.findByRole('switch', { name: 'Can be played offline for Word Garden' }))
    await screen.findByText('Word Garden can no longer be played offline')
    first.unmount()
    renderRoute(<InventoryPage />, { path: '/inventory', role: 'user', api: first.api, controls: first.controls })
    expect(await screen.findByRole('switch', { name: 'Can be played offline for Word Garden' })).not.toBeChecked()
  })

  it('sends one save at a time for an engine (T014)', async () => {
    const { api } = render()
    const toggle = await screen.findByRole('switch', { name: 'Can be played offline for Word Garden' })
    const save = jest.spyOn(api.content, 'setCacheable')
    // Two change events before React re-renders: the second must not send a second save.
    act(() => {
      fireEvent.click(toggle)
      fireEvent.click(toggle)
    })
    await screen.findByText(/Word Garden can/)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('keeps the old value and says why when saving fails (scenario 3)', async () => {
    const { controls } = render()
    const toggle = await screen.findByRole('switch', { name: 'Can be played offline for Word Garden' })
    controls.failNext('Engine is locked')
    await userEvent.click(toggle)
    expect(await screen.findByText('Failed: Engine is locked')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Can be played offline for Word Garden' })).toBeChecked()
    expect(controls.db.engines.find((e) => e.slug === 'word-garden')?.cacheable).toBe(true)
  })

  it('shows contributors a tag and no switch (scenario 4)', async () => {
    render('contributor')
    await screen.findByRole('list', { name: 'Word Garden content' })
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.getAllByText('Can be played offline').length).toBeGreaterThan(0)
    expect(screen.getByText('Online only')).toBeInTheDocument()
  })
})

describe('InventoryPage: delete a version (spec 023, US4)', () => {
  const ftmLines = async () =>
    within(await screen.findByRole('list', { name: 'Feed The Monster content' }))
      .getAllByRole('listitem')
      .map((li) => lineText(li))
  const ftm = async () => within(await screen.findByRole('list', { name: 'Feed The Monster content' }))
  const has = (controls: ReturnType<typeof render>['controls'], id: string) => controls.db.items.some((i) => i.id === id)
  /** Feed The Monster's engine v2 as the sample manifests pin it (Git Issue 148). */
  const PINNED_V2 = 'Engine runtime v2 18.3 MB Pinned by English, Haitian Creole, Hindi and 1 more'
  /** Git Issue 148: Engine runtime v1 (item-001) is pinned by no manifest; this makes it not live either. */
  const notLive = (controls: ReturnType<typeof render>['controls']) => {
    controls.db.revisions.liveItemIds = controls.db.revisions.liveItemIds.filter((id) => id !== 'item-001')
  }

  it('gives editors "Delete this version" per line, named with the version (scenario 1)', async () => {
    render()
    const button = await screen.findByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' })
    expect(button).toHaveTextContent('Delete this version')
    // WCAG 2.5.3 (label in name, T012): the name starts with the words on the button.
    expect(button.textContent).toBe('Delete this version')
    expect((await ftm()).getByRole('button', { name: 'Delete this version, Swahili v1 of Feed The Monster' })).toBeInTheDocument()
  })

  it('offers no delete to contributors (scenario 1)', async () => {
    render('contributor')
    await screen.findByRole('list', { name: 'Feed The Monster content' })
    expect(screen.queryByRole('button', { name: /^Delete / })).not.toBeInTheDocument()
  })

  it('deletes a version that is not live after one confirmation (scenario 2)', async () => {
    const { controls } = render()
    notLive(controls)
    await userEvent.click((await ftm()).getByRole('button', { name: 'Delete this version, Engine runtime v1 of Feed The Monster' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Engine runtime v1?' })
    expect(dialog).toHaveTextContent('Engine runtime — feed-the-monster (v1)')
    expect(dialog).toHaveTextContent('cannot be undone')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Version deleted')).toBeInTheDocument()
    expect(has(controls, 'item-001')).toBe(false)
    // Git Issue 148 (US2.4): no badge moves; v2 keeps the manifests that pin it.
    await waitFor(async () => expect((await ftmLines()).filter((l) => l.startsWith('Engine runtime'))).toEqual([PINNED_V2]))
  })

  it('marks nothing on the version left when the newest is deleted and no manifest pins the other (Git Issue 148, US2.4, review)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    // Zulu's manifest lists no game, so its two Feed The Monster packs are pinned by nothing.
    const pack = { engineSlug: 'feed-the-monster', langCode: 'zu', bookSlug: null, versionNotes: '', file: new File(['zip'], 'zu.zip'), icon: new File(['png'], 'icon.png') }
    await api.uploads.uploadLanguagePack(pack)
    await api.uploads.uploadLanguagePack(pack)
    renderRoute(<InventoryPage />, { path: '/inventory', role: 'user', api, controls })
    const zulu = async () => (await ftmLines()).filter((l) => l.startsWith('Zulu'))
    await waitFor(async () => expect(await zulu()).toEqual([expect.stringMatching(/^Zulu v2 \S+ \S+$/), expect.stringMatching(/^Zulu v1 \S+ \S+$/)]))
    await userEvent.click((await ftm()).getByRole('button', { name: 'Delete this version, Zulu v2 of Feed The Monster' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Delete Zulu v2?' })).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Version deleted')).toBeInTheDocument()
    // The old rule marked the newest version left; the badge comes from the pins, so v1 stays unmarked.
    await waitFor(async () => expect(await zulu()).toEqual([expect.stringMatching(/^Zulu v1 \S+ \S+$/)]))
  })

  it('sends nothing when the confirmation is cancelled (scenario 3)', async () => {
    const { controls } = render()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(has(controls, 'item-002')).toBe(true)
  })

  it('explains a live version and deletes it with "Delete anyway", saying to publish again (scenarios 4, 5, 8)', async () => {
    const { controls } = render()
    // Engine runtime v1 (item-001) is used by the live revision 3 in the seed.
    await userEvent.click((await ftm()).getByRole('button', { name: 'Delete this version, Engine runtime v1 of Feed The Monster' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Delete Engine runtime v1?' })).getByRole('button', { name: 'Delete' }))
    const live = await screen.findByRole('alertdialog', { name: 'Engine runtime v1 is live' })
    expect(live).toHaveTextContent('Version 1 is used by the live revision 3.')
    expect(live).toHaveTextContent('publish again')
    expect(has(controls, 'item-001')).toBe(true)
    expect(await axe(live)).toHaveNoViolations()
    await userEvent.click(within(live).getByRole('button', { name: 'Delete anyway' }))
    expect(await screen.findByText(/was deleted, but the live revision still uses it\. Publish again/)).toBeInTheDocument()
    expect(has(controls, 'item-001')).toBe(false)
    await waitFor(async () => expect((await ftmLines()).filter((l) => l.startsWith('Engine runtime'))).toEqual([PINNED_V2]))
  })

  it('keeps a live version when the second dialog is cancelled (scenario 6)', async () => {
    const { controls } = render()
    await userEvent.click((await ftm()).getByRole('button', { name: 'Delete this version, Engine runtime v1 of Feed The Monster' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    const live = await screen.findByRole('alertdialog', { name: 'Engine runtime v1 is live' })
    await userEvent.click(within(live).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(has(controls, 'item-001')).toBe(true)
    expect((await ftm()).getByRole('button', { name: 'Delete this version, Engine runtime v1 of Feed The Monster' })).toBeInTheDocument()
  })

  it('shows any other failure and keeps the version (scenario 7)', async () => {
    const { controls } = render()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' }))
    controls.failNext('Storage is unavailable')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Storage is unavailable')).toBeInTheDocument()
    expect(has(controls, 'item-002')).toBe(true)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('treats a 409 with another code as an ordinary failure, with no second dialog (edge case, T015)', async () => {
    const { api, controls } = render()
    jest
      .spyOn(api.content, 'deleteVersion')
      .mockRejectedValueOnce(new ApiError('Another delete of this version is running.', 409, { code: 'CONFLICT' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Another delete of this version is running.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(has(controls, 'item-002')).toBe(true)
  })

  it.each([
    [[{ id: 'm1', name: 'English', langCode: 'en' }], "Engine runtime v2 can't be deleted: the manifest English pins it. Move its pin on Manifests first."],
    [
      [
        { id: 'm1', name: 'English', langCode: 'en' },
        { id: 'm2', name: 'English study', langCode: 'en' },
      ],
      "Engine runtime v2 can't be deleted: the manifests English and English study pin it. Move their pins on Manifests first.",
    ],
    [undefined, "Engine runtime v2 can't be deleted: a manifest pins it. Move its pin on Manifests first."],
  ])('names the manifests that pin a version on 409 VERSION_IS_PINNED, with no second dialog (Git Issue 123, US6)', async (manifests, message) => {
    const { api, controls } = render()
    jest
      .spyOn(api.content, 'deleteVersion')
      .mockRejectedValueOnce(new ApiError('The version is pinned.', 409, { code: 'VERSION_IS_PINNED', details: manifests ? { manifests } : undefined }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(has(controls, 'item-002')).toBe(true)
  })

  it('runs one delete at a time: a second click while one is open does nothing (T015)', async () => {
    const { api, controls } = render()
    notLive(controls)
    const remove = jest.spyOn(api.content, 'deleteVersion')
    const list = await ftm()
    await userEvent.click(list.getByRole('button', { name: 'Delete this version, Engine runtime v1 of Feed The Monster' }))
    await screen.findByRole('alertdialog', { name: 'Delete Engine runtime v1?' })
    fireEvent.click(list.getByRole('button', { name: 'Delete this version, Swahili v1 of Feed The Monster', hidden: true }))
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1)
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await screen.findByText('Version deleted')
    expect(remove).toHaveBeenCalledTimes(1)
    expect(remove).toHaveBeenCalledWith('item-001')
  })

  it('passes axe with the delete buttons and the first confirmation (Constitution VI)', async () => {
    const { container } = render()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete this version, Engine runtime v2 of Feed The Monster' }))
    await screen.findByRole('alertdialog', { name: 'Delete Engine runtime v2?' })
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations()
  })
})

describe('InventoryPage: after a delete (spec 023, T013)', () => {
  const confirmDelete = async () =>
    userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
  /** A book's `<details>`, open, found from its (possibly hidden) content list. */
  const openBook = async (title: string) => {
    const book = (await screen.findByRole('list', { name: `${title} content`, hidden: true })).closest('details')
    const summary = book?.querySelector('summary')
    if (!book || !summary) throw new Error(`no book ${title}`)
    if (!book.open) await userEvent.click(summary)
    return { book, summary }
  }

  it('keeps the page in place and moves focus to the version list', async () => {
    const { controls } = render()
    // Git Issue 148: Engine runtime v1 is pinned by no manifest; made not live, it deletes with one confirmation.
    controls.db.revisions.liveItemIds = controls.db.revisions.liveItemIds.filter((id) => id !== 'item-001')
    const { book } = await openBook('The Fox')
    const ftm = within(screen.getByRole('list', { name: 'Feed The Monster content' }))
    await userEvent.click(ftm.getByRole('button', { name: 'Delete this version, Engine runtime v1 of Feed The Monster' }))
    await confirmDelete()
    expect(await screen.findByText('Version deleted')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('list', { name: 'Feed The Monster content' })).toHaveFocus())
    // The tree was not re-mounted: the book opened before the delete is still open.
    expect(book.isConnected && book.open).toBe(true)
  })

  it("moves focus to the engine when a book's last version is gone (the book leaves the tree)", async () => {
    const { api } = render()
    await openBook('The Big Tree')
    // Git Issue 148: English's manifest pins The Big Tree's versions; out of it, they can be deleted.
    const english = (await api.gameManifests.list()).find((m) => m.purpose === 'language' && m.langCode === 'en')
    if (!english) throw new Error('no English manifest')
    await api.gameManifests.removeEntry(english.id, 'word-garden:big-tree', english.version)
    const engine = screen.getByRole('list', { name: 'Word Garden content' }).closest('details')?.querySelector(':scope > summary')
    const list = () => within(screen.getByRole('list', { name: 'The Big Tree content' }))
    await userEvent.click(list().getByRole('button', { name: 'Delete this version, Core pack v1 of The Big Tree (Word Garden)' }))
    await confirmDelete()
    await screen.findByText('Version deleted')
    await userEvent.click(list().getByRole('button', { name: 'Delete this version, English v1 of The Big Tree (Word Garden)' }))
    await confirmDelete()
    await waitFor(() => expect(screen.queryByRole('list', { name: 'The Big Tree content' })).not.toBeInTheDocument())
    await waitFor(() => expect(engine).toHaveFocus())
  })

  it('offers to try again when the content versions fail to load (spec 077, US1)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    jest.spyOn(api.content, 'inventory').mockRejectedValueOnce(new Error('Storage is unavailable'))
    renderRoute(<InventoryPage />, { path: '/inventory', role: 'user', api, controls })
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is unavailable')
    await userEvent.click(screen.getByRole('button', { name: 'Try again loading the content versions' }))
    expect(await screen.findByRole('list', { name: 'Sight Words content' })).toBeInTheDocument()
    expect(screen.queryByText('Storage is unavailable')).not.toBeInTheDocument()
  })
})
