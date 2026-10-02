import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from '@/app/test/renderApp'
import { ApiError } from '@/shared/api'

import { HUNG_MESSAGE, WATCHDOG_MS } from '../model/previewLog'

const thumb = async (list: string, name: string) => within(await screen.findByRole('list', { name: list })).getByRole('button', { name })

async function openPreview(list: string, name: string) {
  const view = renderApp({ url: '/inventory', signedInAs: 'contributor' })
  await userEvent.click(await thumb(list, name))
  const dialog = within(await screen.findByRole('dialog'))
  return { ...view, dialog }
}

/**
 * Posts a console message as the previewed game would. The API serves previews in a CSP sandbox, an opaque origin,
 * so real messages arrive with `origin === 'null'` (spec 003, research §R11).
 */
function gameSays(level: 'log' | 'warn' | 'error', msg: string, origin = 'null') {
  const frame = screen.getByTitle(/^Preview:/)
  if (!(frame instanceof HTMLIFrameElement)) throw new Error('no preview frame')
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', { data: { type: 'cr-preview-log', level, msg }, source: frame.contentWindow, origin }),
    )
  })
}

describe('PreviewDialog (US9)', () => {
  afterEach(() => jest.useRealTimers())

  it('opens from a language pack thumbnail with title, channel, orientation and boot status', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1')
    expect(await dialog.findByRole('heading', { name: 'Feed The Monster — en · production' })).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Booting')
    const frame = dialog.getByTitle('Preview: Feed The Monster — en · production')
    expect(frame).toHaveAttribute('src', expect.stringContaining('/mock-preview.html?'))
    expect(frame.parentElement).toHaveAttribute('data-orientation', 'portrait')
    const console = within(dialog.getByRole('region', { name: 'Console' }))
    expect(console.getByText('[CR-preview] booting Feed The Monster — en (portrait)')).toBeInTheDocument()
    expect(console.getByText('1 line')).toBeInTheDocument()
  })

  it('uses the landscape frame for landscape engines', async () => {
    const { dialog } = await openPreview('The Fox content', 'Preview Swahili v1')
    expect(await dialog.findByRole('heading', { name: 'Word Garden — the-fox — sw · production' })).toBeInTheDocument()
    expect(dialog.getByTitle(/^Preview:/).parentElement).toHaveAttribute('data-orientation', 'landscape')
  })

  it('lists the game console and switches to Running when it is ready', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('warn', 'Audio context suspended')
    gameSays('log', 'window.load — game ready')
    expect(dialog.getByText('Audio context suspended')).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Running')
    expect(dialog.getByText('3 lines')).toBeInTheDocument()
  })

  it('accepts messages from its sandboxed frame by source, whatever the origin, and ignores other windows', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('log', 'from the opaque sandbox origin', 'null')
    gameSays('log', 'from a same-origin frame', window.location.origin)
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data: { type: 'cr-preview-log', level: 'log', msg: 'from elsewhere' }, source: window }),
      )
    })
    expect(dialog.getByText('from the opaque sandbox origin')).toBeInTheDocument()
    expect(dialog.getByText('from a same-origin frame')).toBeInTheDocument()
    expect(dialog.queryByText('from elsewhere')).not.toBeInTheDocument()
  })

  it('shows Error with a count when the game logs errors before it runs', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('error', 'Failed to load level.json')
    expect(dialog.getByRole('status')).toHaveTextContent('Error (1)')
  })

  it('reports a hung game after 25 seconds without output', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
    renderApp({ url: '/inventory', signedInAs: 'contributor' })
    await user.click(await thumb('Feed The Monster content', 'Preview English v1'))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    act(() => jest.advanceTimersByTime(WATCHDOG_MS))
    expect(dialog.getByRole('alert')).toHaveTextContent('The game loaded no content within 25 seconds.')
    expect(dialog.getByText(HUNG_MESSAGE)).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Error (1)')
  })

  it('says when the preview is unavailable', async () => {
    const view = renderApp({ url: '/inventory', signedInAs: 'contributor' })
    jest.spyOn(view.api.content, 'previewInfo').mockRejectedValueOnce(new ApiError('No engine runtime available'))
    await userEvent.click(await thumb('Feed The Monster content', 'Preview English v1'))
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByRole('heading', { name: 'Preview unavailable' })).toBeInTheDocument()
    expect(dialog.getByRole('alert')).toHaveTextContent('No engine runtime available')
  })

  it('clears the log and closes with Escape or Close', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    await userEvent.click(dialog.getByRole('button', { name: 'Clear log' }))
    expect(dialog.getByText('Waiting for the game to boot…')).toBeInTheDocument()
    expect(dialog.getByText('0 lines')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(await thumb('Feed The Monster content', 'Preview English v1'))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
