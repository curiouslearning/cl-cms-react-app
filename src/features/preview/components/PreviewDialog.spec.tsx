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
 * Posts a console message as the previewed game would, in the POC bridge's shape
 * (`Curious-Learning-Deploy/lib/htmlPatch.ts`: `{ type: 'cr-preview-log', level: 'log' | 'info' | 'warn' | 'error', msg }`).
 * The API serves previews in a CSP sandbox, an opaque origin, so real messages arrive with `origin === 'null'`.
 */
function gameSays(level: 'log' | 'info' | 'warn' | 'error', msg: string, origin = 'null') {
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

  it('opens from a language pack thumbnail with title, orientation and boot status (no channel, spec 044)', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    expect(await dialog.findByRole('heading', { name: 'Feed The Monster — en' })).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Booting')
    const frame = dialog.getByTitle('Preview: Feed The Monster — en')
    expect(frame).toHaveAttribute('src', expect.stringContaining('/mock-preview.html?'))
    expect(frame.parentElement).toHaveAttribute('data-orientation', 'portrait')
    const console = within(dialog.getByRole('region', { name: 'Console' }))
    expect(console.getByText('[CR-preview] booting Feed The Monster — en (portrait)')).toBeInTheDocument()
    expect(console.getByText('1 line')).toBeInTheDocument()
  })

  it('uses the landscape frame for landscape engines', async () => {
    const { dialog } = await openPreview('The Fox content', 'Preview Swahili v1 of The Fox (Word Garden)')
    expect(await dialog.findByRole('heading', { name: 'Word Garden — the-fox — sw' })).toBeInTheDocument()
    expect(dialog.getByTitle(/^Preview:/).parentElement).toHaveAttribute('data-orientation', 'landscape')
  })

  it('lists the game console and switches to Running when it is ready', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('warn', 'Audio context suspended')
    gameSays('log', 'window.load — game ready')
    expect(dialog.getByText('Audio context suspended')).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Running')
    expect(dialog.getByText('3 lines')).toBeInTheDocument()
  })

  it('sandboxes the game frame like the API CSP, keeping the POC permissions (T035)', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    const frame = await dialog.findByTitle(/^Preview:/)
    expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-pointer-lock allow-popups')
    // The POC's frame allowed these; the microphone is kept for games that listen (adminUi.ts preview-frame).
    expect(frame).toHaveAttribute('allow', 'autoplay; fullscreen; microphone')
    // The site's own pages may use the microphone (Git Issue 41): a game must not share their origin.
    expect(frame.getAttribute('sandbox')?.split(' ')).not.toContain('allow-same-origin')
  })

  it('accepts messages from its sandboxed frame by source, whatever the origin, and ignores other windows', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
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
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('error', 'Failed to load level.json')
    expect(dialog.getByRole('status')).toHaveTextContent('Error (1)')
  })

  it('reports a hung game after 25 seconds without output', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
    renderApp({ url: '/inventory', signedInAs: 'contributor' })
    await user.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    act(() => jest.advanceTimersByTime(WATCHDOG_MS))
    expect(dialog.getByRole('alert')).toHaveTextContent('The game loaded no content within 25 seconds.')
    expect(dialog.getByText(HUNG_MESSAGE)).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Error (1)')
  })

  it('keeps the game frame after the watchdog fires, so a slow game can still boot and be watched (T033)', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
    renderApp({ url: '/inventory', signedInAs: 'contributor' })
    await user.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    act(() => jest.advanceTimersByTime(WATCHDOG_MS))
    // The watchdog's report is unchanged (alert, console line, Error status) ...
    expect(dialog.getByRole('alert')).toHaveTextContent('The game loaded no content within 25 seconds.')
    // ... but, as in the POC, the frame stays, and late output still arrives.
    expect(dialog.getByTitle(/^Preview:/)).toBeInTheDocument()
    gameSays('info', '[CR-load] window.load')
    expect(dialog.getByText('[CR-load] window.load')).toBeInTheDocument()
    expect(dialog.getByRole('status')).toHaveTextContent('Running')
  })

  it('reports a hung game when the bridge only says the script is running (T041)', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
    renderApp({ url: '/inventory', signedInAs: 'contributor' })
    await user.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('info', '[CR-load] script running, readyState=loading')
    expect(dialog.getByRole('status')).toHaveTextContent('Booting')
    act(() => jest.advanceTimersByTime(WATCHDOG_MS))
    expect(dialog.getByRole('alert')).toHaveTextContent('The game loaded no content within 25 seconds.')
  })

  it('reads every level the console bridge sends (log, info, warn, error), as in the POC', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('info', '[CR-load] script running, readyState=loading')
    gameSays('warn', 'Audio context suspended')
    gameSays('error', '[window.error] boom')
    expect(dialog.getByText('[CR-load] script running, readyState=loading')).toBeInTheDocument()
    expect(dialog.getByText('[window.error] boom')).toBeInTheDocument()
  })

  it('says when the preview is unavailable', async () => {
    const view = renderApp({ url: '/inventory', signedInAs: 'contributor' })
    jest.spyOn(view.api.content, 'previewInfo').mockRejectedValueOnce(new ApiError('No engine runtime available'))
    await userEvent.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByRole('heading', { name: 'Preview unavailable' })).toBeInTheDocument()
    expect(dialog.getByRole('alert')).toHaveTextContent('No engine runtime available')
  })

  it.each<[string, () => Promise<unknown>]>([
    ['while the preview is still loading', () => new Promise(() => undefined)],
    ['when the preview failed', () => Promise.reject(new ApiError('No engine runtime available'))],
  ])('drops console messages %s, when there is no game frame (T042)', async (_, answer) => {
    const view = renderApp({ url: '/inventory', signedInAs: 'contributor' })
    // Justified cast: the stand-in never resolves or only rejects, so its Promise<unknown> never yields a value.
    jest.spyOn(view.api.content, 'previewInfo').mockImplementationOnce(answer as typeof view.api.content.previewInfo)
    await userEvent.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
    const dialog = within(await screen.findByRole('dialog'))
    await dialog.findByRole('heading', { name: /Loading preview…|Preview unavailable/ })
    expect(dialog.queryByTitle(/^Preview:/)).not.toBeInTheDocument()
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data: { type: 'cr-preview-log', level: 'log', msg: 'from some window' }, source: window }),
      )
    })
    expect(dialog.queryByText('from some window')).not.toBeInTheDocument()
  })

  it('clears the log and closes with Escape or Close', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    await userEvent.click(dialog.getByRole('button', { name: 'Clear log' }))
    expect(dialog.getByText('Waiting for the game to boot…')).toBeInTheDocument()
    // Upright: no italic face of the mono font is loaded, so a browser would slant it artificially (spec 112).
    expect(getComputedStyle(dialog.getByText('Waiting for the game to boot…')).fontStyle).not.toBe('italic')
    expect(dialog.getByText('0 lines')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  describe('after the watchdog, and on close (T043)', () => {
    async function hungPreview() {
      jest.useFakeTimers()
      const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
      const view = renderApp({ url: '/inventory', signedInAs: 'contributor' })
      await user.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
      const dialog = within(await screen.findByRole('dialog'))
      await dialog.findByRole('heading', { name: /Feed The Monster/ })
      act(() => jest.advanceTimersByTime(WATCHDOG_MS))
      return { ...view, user, dialog }
    }

    it('removes the hung alert once the game is Running', async () => {
      const { dialog } = await hungPreview()
      expect(dialog.getByRole('alert')).toHaveTextContent('The game loaded no content within 25 seconds.')
      gameSays('log', 'level 1 started')
      expect(dialog.getByRole('status')).toHaveTextContent('Running')
      expect(dialog.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('starts clean when closed and reopened after the watchdog', async () => {
      const { user, dialog } = await hungPreview()
      await user.click(dialog.getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await user.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
      const again = within(await screen.findByRole('dialog'))
      await again.findByRole('heading', { name: /Feed The Monster/ })
      expect(again.queryByRole('alert')).not.toBeInTheDocument()
      expect(again.queryByText(HUNG_MESSAGE)).not.toBeInTheDocument()
      expect(again.getByRole('status')).toHaveTextContent('Booting')
      expect(again.getByText('1 line')).toBeInTheDocument()
    })

    it('clears its watchdog timer and message listener when it closes', async () => {
      jest.useFakeTimers()
      const removed = jest.spyOn(window, 'removeEventListener')
      const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) })
      renderApp({ url: '/inventory', signedInAs: 'contributor' })
      await user.click(await thumb('Feed The Monster content', 'Preview English v1 of Feed The Monster'))
      const dialog = within(await screen.findByRole('dialog'))
      await dialog.findByRole('heading', { name: /Feed The Monster/ })
      const pending = jest.getTimerCount()
      await user.click(dialog.getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(removed).toHaveBeenCalledWith('message', expect.any(Function))
      expect(jest.getTimerCount()).toBeLessThan(pending)
      removed.mockRestore()
    })
  })

  it('shows a warn line in the warning style and an info line as a plain log line', async () => {
    const { dialog } = await openPreview('Feed The Monster content', 'Preview English v1 of Feed The Monster')
    await dialog.findByRole('heading', { name: /Feed The Monster/ })
    gameSays('warn', 'Audio context suspended')
    gameSays('info', '[CR-load] DOMContentLoaded')
    // The line's level drives its color (the theme's warning / error palette); spec 004 marks it with data-level.
    expect(dialog.getByText('Audio context suspended').closest('li')).toHaveAttribute('data-level', 'warn')
    expect(dialog.getByText('[CR-load] DOMContentLoaded').closest('li')).toHaveAttribute('data-level', 'log')
  })
})

