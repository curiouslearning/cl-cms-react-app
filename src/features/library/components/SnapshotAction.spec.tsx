import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, NetworkError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { renderForm } from './renderForm'
import { SnapshotAction } from './SnapshotAction'

/** The snapshot message's status (the toaster has a status region too). */
const status = () => screen.getAllByRole('status').find((e) => e.textContent === '' ? e.tagName === 'DIV' && !e.hasAttribute('aria-live') : /^(Snapshot|No changes)/.test(e.textContent ?? ''))

function open(mock = createMockApi({ signedInAs: 'user', now: () => new Date('2026-11-06T10:00:00.000Z') })) {
  const onTaken = jest.fn()
  const view = renderForm((l) => <SnapshotAction languageCode={l.code} onTaken={onTaken} />, { mock })
  return { ...view, mock, onTaken }
}

describe('SnapshotAction (spec 016, US5)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('is busy and ignores a second press while the request runs, then says "Snapshot <id> created" (scenario 1)', async () => {
    const mock = createMockApi({ signedInAs: 'user', now: () => new Date('2026-11-06T10:00:00.000Z') })
    const real = mock.api.library.createSnapshot
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const create = jest.spyOn(mock.api.library, 'createSnapshot').mockImplementation(async (code) => {
      await gate
      return real(code)
    })
    const { onTaken } = open(mock)
    await userEvent.click(await screen.findByRole('button', { name: 'Take snapshot' }))
    const busy = screen.getByRole('button', { name: 'Taking snapshot…' })
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(busy)
    expect(create).toHaveBeenCalledTimes(1)
    release()
    await waitFor(() => expect(status()).toHaveTextContent(/created$/))
    expect(screen.getByRole('button', { name: 'Take snapshot' })).not.toHaveAttribute('aria-disabled')
    expect(status()).toHaveTextContent('Snapshot en-2026-11-06.1 created')
    expect(screen.getByText('en-2026-11-06.1')).toBeInTheDocument()
    expect(onTaken).toHaveBeenCalledWith(expect.objectContaining({ id: 'en-2026-11-06.1', unchanged: false }))
  })

  it('says "No changes since <id>" when the library is unchanged (scenario 2)', async () => {
    const mock = createMockApi({ signedInAs: 'user', now: () => new Date('2026-11-06T10:00:00.000Z') })
    await mock.api.library.createSnapshot('en')
    const { onTaken } = open(mock)
    await userEvent.click(await screen.findByRole('button', { name: 'Take snapshot' }))
    await waitFor(() => expect(status()).toHaveTextContent('No changes since en-2026-11-06.1'))
    expect(onTaken).toHaveBeenCalledWith(expect.objectContaining({ unchanged: true }))
  })

  it.each([
    [403, 'Read-only access: contributors cannot modify content'],
    [400, 'Unknown language "en"'],
  ])('shows a %s failure and no snapshot message (scenario 3)', async (code, message) => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.library, 'createSnapshot').mockRejectedValueOnce(new ApiError(message, code))
    const { onTaken } = open(mock)
    await userEvent.click(await screen.findByRole('button', { name: 'Take snapshot' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(onTaken).not.toHaveBeenCalled()
    expect(status()?.textContent ?? '').toBe('')
  })

  it('shows a network failure, and a retry that works clears it', async () => {
    const mock = createMockApi({ signedInAs: 'user', now: () => new Date('2026-11-06T10:00:00.000Z') })
    jest.spyOn(mock.api.library, 'createSnapshot').mockRejectedValueOnce(new NetworkError())
    open(mock)
    await userEvent.click(await screen.findByRole('button', { name: 'Take snapshot' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the CMS server")
    await userEvent.click(screen.getByRole('button', { name: 'Take snapshot' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    await waitFor(() => expect(status()).toHaveTextContent(/created$/))
  })

  it('has no accessibility violations', async () => {
    const view = open()
    await userEvent.click(await screen.findByRole('button', { name: 'Take snapshot' }))
    await waitFor(() => expect(status()).toHaveTextContent(/created$/))
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
