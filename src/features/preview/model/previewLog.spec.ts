import {
  HUNG_MESSAGE,
  initialPreviewLog,
  parsePreviewMessage,
  previewLogReducer,
  statusLabel,
  type PreviewAction,
  type PreviewLogState,
} from './previewLog'

const at = new Date(2026, 8, 30, 9, 5, 7)
const run = (...actions: PreviewAction[]): PreviewLogState => actions.reduce(previewLogReducer, initialPreviewLog)
const line = (msg: string, level: 'log' | 'warn' | 'error' = 'log'): PreviewAction => ({ type: 'line', level, msg, at })

describe('preview log', () => {
  it('starts waiting, then boots', () => {
    expect(statusLabel(initialPreviewLog)).toBe('Waiting')
    expect(statusLabel(run({ type: 'status', status: 'boot' }))).toBe('Booting')
  })

  it('records timestamped lines', () => {
    expect(run(line('hello')).lines).toEqual([{ id: 1, time: '09:05:07', level: 'log', msg: 'hello' }])
  })

  it('switches to Running when the game reports it is ready', () => {
    const state = run({ type: 'status', status: 'boot' }, line('DOMContentLoaded'))
    expect(state).toMatchObject({ status: 'run', ran: true })
  })

  it('shows errors before the game runs, counting them', () => {
    const state = run({ type: 'status', status: 'boot' }, line('missing asset', 'error'), line('another', 'error'))
    expect(statusLabel(state)).toBe('Error (2)')
  })

  it('keeps Running when errors arrive after boot', () => {
    const state = run(line('game ready'), line('late failure', 'error'))
    expect(state.status).toBe('run')
    expect(state.errorCount).toBe(1)
  })

  it('reports a hung boot only when the game produced no output', () => {
    const hung = run({ type: 'status', status: 'boot' }, line('[CR-preview] booting'), { type: 'watchdog', at })
    expect(hung.status).toBe('err')
    expect(hung.lines.at(-1)?.msg).toBe(HUNG_MESSAGE)
    const chatty = run(line('[CR-preview] booting'), line('loading level 1'), { type: 'watchdog', at })
    expect(chatty.lines).toHaveLength(2)
  })

  it('resets', () => {
    expect(run(line('x'), { type: 'reset' })).toEqual(initialPreviewLog)
  })

  it('parses messages posted by the game and ignores others', () => {
    expect(parsePreviewMessage({ type: 'cr-preview-log', level: 'warn', msg: 'slow' })).toEqual({ level: 'warn', msg: 'slow' })
    expect(parsePreviewMessage({ type: 'cr-preview-log', level: 'weird', msg: 5 })).toEqual({ level: 'log', msg: '5' })
    expect(parsePreviewMessage({ type: 'other' })).toBeNull()
    expect(parsePreviewMessage('cr-preview-log')).toBeNull()
  })
})
