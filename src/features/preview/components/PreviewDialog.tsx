import { useEffect, useReducer, useRef, useState } from 'react'

import { errorMessage, useApi, type Orientation } from '@/shared/api'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'

import { HUNG_MESSAGE, initialPreviewLog, parsePreviewMessage, previewLogReducer, statusLabel, WATCHDOG_MS } from '../model/previewLog'

type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly title: string; readonly orientation: Orientation; readonly entryUrl: string }
  | { readonly status: 'error'; readonly message: string }

const PILL: Record<'wait' | 'boot' | 'run' | 'err', string> = {
  wait: 'text-muted-foreground',
  boot: 'text-warning border-warning/40',
  run: 'text-success border-success/40',
  err: 'text-destructive border-destructive/50',
}

const DOT: Record<'wait' | 'boot' | 'run' | 'err', string> = {
  wait: 'bg-muted-foreground',
  boot: 'bg-warning animate-pulse',
  run: 'bg-success',
  err: 'bg-destructive',
}

interface PreviewDialogProps {
  /** The language pack to preview; `null` closes the dialog. */
  readonly itemId: string | null
  readonly onClose: () => void
}

/** A playable preview of a language pack in a phone frame, with its console (US9). */
export function PreviewDialog({ itemId, onClose }: PreviewDialogProps) {
  return (
    <Dialog open={itemId !== null} onOpenChange={(open) => !open && onClose()}>
      {itemId ? <PreviewBody key={itemId} itemId={itemId} onClose={onClose} /> : null}
    </Dialog>
  )
}

function PreviewBody({ itemId, onClose }: { readonly itemId: string; readonly onClose: () => void }) {
  const api = useApi()
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [log, dispatch] = useReducer(previewLogReducer, initialPreviewLog)
  const frame = useRef<HTMLIFrameElement>(null)
  const consoleEnd = useRef<HTMLLIElement>(null)

  useEffect(() => {
    let active = true
    let watchdog: ReturnType<typeof setTimeout> | undefined
    api.content.previewInfo(itemId).then(
      (info) => {
        if (!active) return
        setLoad({ status: 'ready', title: `${info.title} · ${info.channel}`, orientation: info.orientation, entryUrl: info.entryUrl })
        dispatch({ type: 'status', status: 'boot' })
        const orientation = info.orientation === 'landscape' ? 'landscape' : 'portrait'
        dispatch({ type: 'line', level: 'log', msg: `[CR-preview] booting ${info.title} (${orientation})`, at: new Date() })
        watchdog = setTimeout(() => dispatch({ type: 'watchdog', at: new Date() }), WATCHDOG_MS)
      },
      (e: unknown) => {
        if (!active) return
        setLoad({ status: 'error', message: errorMessage(e) })
        dispatch({ type: 'status', status: 'err' })
      },
    )
    return () => {
      active = false
      clearTimeout(watchdog)
    }
  }, [api, itemId])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Only listen to our own preview frame; with no frame yet (loading, failed), nothing is ours (T042).
      if (!frame.current || event.source !== frame.current.contentWindow) return
      const message = parsePreviewMessage(event.data)
      if (message) dispatch({ type: 'line', ...message, at: new Date() })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    consoleEnd.current?.scrollIntoView?.({ block: 'nearest' })
  }, [log.lines.length])

  const hung = !log.ran && log.lines.some((l) => l.msg === HUNG_MESSAGE)
  const landscape = load.status === 'ready' && load.orientation === 'landscape'
  const title = load.status === 'ready' ? load.title : load.status === 'error' ? 'Preview unavailable' : 'Loading preview…'

  return (
    <DialogContent showCloseButton={false} className="flex h-[min(840px,94vh)] w-[min(1240px,97vw)] max-w-none flex-col gap-0 p-0 sm:max-w-none">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <DialogTitle className="truncate text-sm">{title}</DialogTitle>
        <DialogDescription className="sr-only">Game preview with its console output</DialogDescription>
        <div className="flex shrink-0 items-center gap-2">
          <span role="status" className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold', PILL[log.status])}>
            <span aria-hidden="true" className={cn('size-2 rounded-full', DOT[log.status])} />
            {statusLabel(log)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const status = log.status
              dispatch({ type: 'reset' })
              dispatch({ type: 'status', status })
            }}
          >
            Clear log
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="bg-muted relative flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-5">
          {load.status === 'error' || hung ? (
            <p role="alert" className="text-destructive max-w-md text-center text-sm">
              {load.status === 'error'
                ? load.message
                : 'The game loaded no content within 25 seconds. It may be hung (bad engine URL template, missing assets, or a blocked resource). See the console panel for details.'}
            </p>
          ) : null}
          {/* The frame stays after the watchdog fires, as in the POC: a slow game can still boot (T033). */}
          {load.status === 'ready' ? (
            <div
              data-orientation={landscape ? 'landscape' : 'portrait'}
              className={cn(
                'relative max-h-full max-w-full overflow-hidden rounded-[38px] border-[12px] border-slate-700 bg-black shadow-2xl',
                landscape ? 'aspect-[19.5/9] w-full' : 'aspect-[9/19.5] h-full',
              )}
            >
              <iframe
                ref={frame}
                title={`Preview: ${load.title}`}
                src={load.entryUrl}
                // Defense in depth: the same sandbox the API's CSP applies to preview entries (an opaque origin, no
                // cookies). The `allow` list matches the POC's preview frame.
                sandbox="allow-scripts allow-pointer-lock allow-popups"
                allow="autoplay; fullscreen; microphone"
                allowFullScreen
                className="absolute inset-0 size-full border-0 bg-black"
              />
            </div>
          ) : null}
        </div>
        <section aria-label="Console" className="bg-background flex min-h-0 flex-col border-t md:w-96 md:border-t-0 md:border-l">
          <div className="text-muted-foreground flex items-center justify-between border-b px-3 py-2 text-[11px] tracking-wider uppercase">
            <span>Console</span>
            <span>
              {log.lines.length} {log.lines.length === 1 ? 'line' : 'lines'}
            </span>
          </div>
          <ol className="min-h-0 flex-1 overflow-auto px-3 py-2 font-mono text-[11px] leading-relaxed">
            {log.lines.length === 0 ? <li className="text-muted-foreground italic">Waiting for the game to boot…</li> : null}
            {log.lines.map((l) => (
              <li
                key={l.id}
                className={cn('border-b border-black/5 py-px break-words whitespace-pre-wrap', l.level === 'warn' && 'text-warning', l.level === 'error' && 'text-destructive')}
              >
                <span className="text-muted-foreground mr-1.5">{l.time}</span>
                {l.msg}
              </li>
            ))}
            <li ref={consoleEnd} aria-hidden="true" />
          </ol>
        </section>
      </div>
    </DialogContent>
  )
}
