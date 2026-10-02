/** Preview dialog state: boot status plus the game's console output (US9). */

export type PreviewStatus = 'wait' | 'boot' | 'run' | 'err'
export type LogLevel = 'log' | 'warn' | 'error'

export interface LogLine {
  readonly id: number
  /** `HH:MM:SS` */
  readonly time: string
  readonly level: LogLevel
  readonly msg: string
}

export interface PreviewLogState {
  readonly status: PreviewStatus
  readonly lines: readonly LogLine[]
  readonly errorCount: number
  /** The game reported that it is running. */
  readonly ran: boolean
}

export type PreviewAction =
  | { readonly type: 'reset' }
  | { readonly type: 'status'; readonly status: PreviewStatus }
  | { readonly type: 'line'; readonly level: LogLevel; readonly msg: string; readonly at: Date }
  | { readonly type: 'watchdog'; readonly at: Date }

/** A boot that emits nothing for this long is reported as hung. */
export const WATCHDOG_MS = 25_000

/**
 * What a console line says about the boot (T041). The console bridge (the API's `previews.html.ts`, after the POC's
 * `lib/htmlPatch.ts`) emits three `[CR-load]` milestones: `script running, readyState=…` (the bridge itself ran),
 * `DOMContentLoaded` (the HTML is parsed) and `window.load` (the page and its resources have loaded). Only
 * `window.load` means the game started; the other two arrive for every page, so they must not count. Any other line
 * from the game itself also means it is running. `[CR-preview]` lines are the dialog's own.
 * The POC counted any line matching /window.load|DOMContentLoaded|loaded|ready|running/, which "script running"
 * matched, so with the bridge every game looked Running at once: a deliberate improvement over the POC.
 */
type LineKind = 'own' | 'milestone' | 'started' | 'game'

const STARTED_MILESTONE = '[CR-load] window.load'

function kindOf(msg: string): LineKind {
  if (msg.startsWith('[CR-preview]')) return 'own'
  if (msg.startsWith(STARTED_MILESTONE)) return 'started'
  if (msg.startsWith('[CR-load]')) return 'milestone'
  return 'game'
}

export const HUNG_MESSAGE =
  '[CR-preview] no output from the game after 25s — the preview appears hung. Check server logs and the engine URL template.'

export const initialPreviewLog: PreviewLogState = { status: 'wait', lines: [], errorCount: 0, ran: false }

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`

function append(state: PreviewLogState, level: LogLevel, msg: string, at: Date): PreviewLogState {
  const lines = [...state.lines, { id: state.lines.length + 1, time: clock(at), level, msg }]
  if (level === 'error') {
    return { ...state, lines, errorCount: state.errorCount + 1, status: state.ran ? state.status : 'err' }
  }
  const kind = kindOf(msg)
  if (kind === 'started' || kind === 'game') return { ...state, lines, ran: true, status: 'run' }
  return { ...state, lines }
}

export function previewLogReducer(state: PreviewLogState, action: PreviewAction): PreviewLogState {
  switch (action.type) {
    case 'reset':
      return initialPreviewLog
    case 'status':
      return { ...state, status: action.status }
    case 'line':
      return append(state, action.level, action.msg, action.at)
    case 'watchdog':
      // No output from the game itself so far (only our own boot line and the bridge's page milestones).
      if (state.ran || state.lines.some((l) => kindOf(l.msg) === 'game')) return state
      return { ...append(state, 'error', HUNG_MESSAGE, action.at), status: 'err' }
    default: {
      const exhaustive: never = action
      return exhaustive
    }
  }
}

export function statusLabel(state: Pick<PreviewLogState, 'status' | 'errorCount'>): string {
  switch (state.status) {
    case 'wait':
      return 'Waiting'
    case 'boot':
      return 'Booting'
    case 'run':
      return 'Running'
    case 'err':
      return state.errorCount > 0 ? `Error (${state.errorCount})` : 'Error'
    default: {
      const exhaustive: never = state.status
      return exhaustive
    }
  }
}

/** Reads a `{ type: 'cr-preview-log', level, msg }` message posted by the previewed game. */
export function parsePreviewMessage(data: unknown): { level: LogLevel; msg: string } | null {
  if (typeof data !== 'object' || data === null || !('type' in data) || data.type !== 'cr-preview-log') return null
  const level: LogLevel = 'level' in data && (data.level === 'warn' || data.level === 'error') ? data.level : 'log'
  const msg = 'msg' in data && data.msg != null ? String(data.msg) : ''
  return { level, msg }
}
