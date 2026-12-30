import { screen } from '@testing-library/react'
import { axe } from 'jest-axe'

import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { SnapshotPage } from './SnapshotPage'

async function open({ id, role = 'user' as const, fail }: { readonly id?: string; readonly role?: 'user' | 'contributor'; readonly fail?: ApiError } = {}) {
  const mock = createMockApi({ signedInAs: 'user', now: () => new Date('2026-12-30T10:00:00.000Z') })
  const taken = await mock.api.library.createSnapshot('en')
  mock.controls.signInAs(role)
  if (fail) jest.spyOn(mock.api.library, 'snapshot').mockRejectedValueOnce(fail)
  renderRoute(<main><SnapshotPage /></main>, { path: '/library/snapshots/:id', url: `/library/snapshots/${id ?? taken.id}`, role, ...mock })
  return taken
}

describe('SnapshotPage (Git Issue 58, US3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows when the snapshot was taken, its counts and every item', async () => {
    const taken = await open()
    expect(await screen.findByText(new RegExp(`Words: ${String(taken.counts.word)}`))).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'en-2026-12-30.1' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(taken.items.length + 1)
    expect(screen.getByRole('rowheader', { name: 'cat' })).toBeInTheDocument()
    expect(screen.getByText(new RegExp(` by ${taken.createdBy ?? ''}`))).toBeInTheDocument()
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('does not name who took it to a contributor', async () => {
    await open({ role: 'contributor' })
    expect(await screen.findByRole('rowheader', { name: 'cat' })).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('@')
  })

  it('says that no snapshot has the address, with nothing to try again', async () => {
    await open({ id: 'en-2020-01-01.1' })
    expect(await screen.findByText(/This snapshot doesn't exist/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Try again/ })).not.toBeInTheDocument()
  })

  it('offers to try again after another failure', async () => {
    await open({ fail: new ApiError('Broken', 500) })
    expect(await screen.findByText(/Couldn't load the snapshot: Broken/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument()
  })
})
