import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { VersionPage } from './VersionPage'

const setup = () => createMockApi({ signedInAs: 'user', now: () => new Date('2026-12-30T10:00:00.000Z') })
type Mock = ReturnType<typeof setup>

const open = (mock: Mock, id: string) => renderRoute(<main><VersionPage /></main>, { path: '/inventory/versions/:id', url: `/inventory/versions/${id}`, role: 'user', ...mock })

/** What revision `number` sent of Feed The Monster: its engine (in several languages) and its English pack. */
function firstGame(mock: Mock, number = 3) {
  const game = mock.controls.db.revisions.files[String(number)]?.find((a) => a.appId === 'feed-the-monster::en')
  const [engine = '', english = ''] = game?.itemIds ?? []
  return { engine, english }
}

/** The value beside a fact's name. */
const fact = (name: string, within_: HTMLElement = document.body) => within(within_).getByText(name, { selector: 'dt' }).nextElementSibling

describe('VersionPage (Git Issue 58)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows an upload: not built from a snapshot, its uploader by id and role, and its checksum (US1)', async () => {
    const mock = setup()
    const item = await mock.api.uploads.uploadLanguagePack({ engineSlug: 'feed-the-monster', langCode: 'sw', bookSlug: null, versionNotes: '', file: new File(['zip'], 'sw.zip'), icon: new File(['png'], 'i.png') })
    open(mock, item.id)
    expect(await screen.findByRole('heading', { level: 2, name: `Language pack — feed-the-monster / Swahili (v${String(item.version)})` })).toBeInTheDocument()
    expect(fact('Came from')).toHaveTextContent('not built from a snapshot')
    const me = mock.controls.db.users.find((u) => u.email === mock.controls.db.session.user?.email)
    expect(fact('Uploaded by (user id)')).toHaveTextContent(me?.id ?? 'none')
    expect(fact('Role then')).toHaveTextContent('user')
    expect(fact('ZIP checksum (SHA-256)')).toHaveTextContent(/^[0-9a-f]{64}$/)
    expect(screen.getByText('No Publish has sent this version yet.')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('@')
  })

  it('says "Not recorded" for what older uploads and publishes did not keep (US1, US2)', async () => {
    const mock = setup()
    open(mock, firstGame(mock).english)
    expect(await screen.findByRole('heading', { name: 'Published in revision 3' })).toBeInTheDocument()
    for (const name of ['Role then', 'ZIP checksum (SHA-256)', 'Library snapshot', 'Review states then']) expect(fact(name)).toHaveTextContent('Not recorded')
    expect(screen.queryByRole('button', { name: /library item/ })).not.toBeInTheDocument()
  })

  it('links each language to its snapshot, counts the review states, and reads one language\'s items when asked (US2)', async () => {
    const mock = setup()
    const { number } = await mock.api.revisions.publish()
    const { engine } = firstGame(mock, number)
    const read = jest.spyOn(mock.api.content, 'provenance')
    open(mock, engine)
    expect(await screen.findByRole('heading', { name: `Published in revision ${String(number)}` })).toBeInTheDocument()
    expect(screen.getByText('Live')).toBeInTheDocument()
    const english = await screen.findByRole('region', { name: 'English' })
    expect(within(english).getByRole('link', { name: 'en-2026-12-30.1' })).toHaveAttribute('href', '/library/snapshots/en-2026-12-30.1')
    expect(fact('Review states then', english)).toHaveTextContent('Problem found: 1')
    expect(read).toHaveBeenCalledTimes(1)
    const button = within(english).getByRole('button', { name: /^Show the \d+ library items, English$/ })
    await userEvent.click(button)
    const table = await within(english).findByRole('region', { name: 'Library items, English' })
    expect(read).toHaveBeenLastCalledWith(engine, { revision: number, langCode: 'en' })
    expect(within(table).getByRole('row', { name: /en\.word\.cat / })).toHaveTextContent('Not reviewed')
    expect(within(table).getByText(/, changed since/)).toBeInTheDocument()
    expect(within(english).getByRole('button', { name: /^Hide the/ })).toHaveAttribute('aria-expanded', 'true')
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('says when the record is that of a revision a rollback put back (US2)', async () => {
    const mock = setup()
    const { number } = await mock.api.revisions.publish()
    await mock.api.revisions.publish()
    await mock.api.revisions.rollback(number)
    open(mock, firstGame(mock, number).english)
    expect(await screen.findByText(new RegExp(`it put revision ${String(number)} back`))).toBeInTheDocument()
  })

  it('says that no version has the address, and offers to try again after another failure (US1)', async () => {
    const mock = setup()
    const { unmount } = open(mock, 'nope')
    expect(await screen.findByText(/This version doesn't exist/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Try again/ })).not.toBeInTheDocument()
    unmount()
    jest.spyOn(mock.api.content, 'provenance').mockRejectedValueOnce(new ApiError('Broken', 500))
    open(mock, firstGame(mock).english)
    expect(await screen.findByText(/Couldn't load the version: Broken/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument()
  })
})
