import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'

import { errorMessage, useApi, type DraftPreviewInfo, type Orientation, type PreviewInfo } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'

import { HUNG_MESSAGE, initialPreviewLog, type LogLevel, parsePreviewMessage, previewLogReducer, statusLabel, WATCHDOG_MS } from '../model/previewLog'

type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly title: string; readonly orientation: Orientation; readonly entryUrl: string }
  | { readonly status: 'error'; readonly message: string }

type Tone = 'wait' | 'boot' | 'run' | 'err'

/** The status pill's text and border colors, from the theme's semantic palette. */
const PILL: Record<Tone, { readonly color: string; readonly borderColor: string }> = {
  wait: { color: 'text.secondary', borderColor: 'divider' },
  boot: { color: 'warning.main', borderColor: 'warning.main' },
  run: { color: 'success.main', borderColor: 'success.main' },
  err: { color: 'error.main', borderColor: 'error.main' },
}

const DOT: Record<Tone, string> = {
  wait: 'text.secondary',
  boot: 'warning.main',
  run: 'success.main',
  err: 'error.main',
}

const LINE_COLOR: Record<LogLevel, string | undefined> = { log: undefined, warn: 'warning.main', error: 'error.main' }

interface PreviewDialogProps {
  /** The language pack to preview; `null` closes the dialog. */
  readonly itemId: string | null
  readonly onClose: () => void
}

/** A playable preview of a language pack in a phone frame, with its console (US9). */
export function PreviewDialog({ itemId, onClose }: PreviewDialogProps) {
  return (
    <Dialog open={itemId !== null} onOpenChange={(open) => !open && onClose()}>
      {itemId ? (
        <DialogContent showCloseButton={false} wide>
          <PackPreview key={itemId} itemId={itemId} onClose={onClose} />
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

function PackPreview({ itemId, onClose }: { readonly itemId: string; readonly onClose: () => void }) {
  const api = useApi()
  const create = useCallback(() => api.content.previewInfo(itemId), [api, itemId])
  return <PreviewBody create={create} onClose={onClose} />
}

/** A game of a language, as its Apps tab lists it. */
export interface DraftGame {
  readonly langCode: string
  readonly appKey: string
}

/** A language's game with the library as it is now, before Publish (Git Issue 57); `null` closes the dialog. */
export function DraftPreviewDialog({ game, onClose }: { readonly game: DraftGame | null; readonly onClose: () => void }) {
  return (
    <Dialog open={game !== null} onOpenChange={(open) => !open && onClose()}>
      {game ? (
        <DialogContent showCloseButton={false} wide>
          <DraftPreview key={`${game.langCode} ${game.appKey}`} game={game} onClose={onClose} />
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

function DraftPreview({ game, onClose }: { readonly game: DraftGame; readonly onClose: () => void }) {
  const api = useApi()
  const { langCode, appKey } = game
  const [chosen, setChosen] = useState<string>()
  // What the last preview said: the document it plays and those it could, kept while another one starts.
  const [answer, setAnswer] = useState<Pick<DraftPreviewInfo, 'content' | 'contents'>>()
  const create = useCallback(async () => {
    const info = await api.content.draftPreviewInfo(langCode, appKey, chosen)
    setAnswer({ content: info.content, contents: info.contents })
    return info
  }, [api, langCode, appKey, chosen])
  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        sx={{ alignItems: { md: 'center' }, justifyContent: 'space-between', gap: 1.5, borderBottom: 1, borderColor: 'divider', px: 2, py: 1, typography: 'body2' }}
      >
        <Box role="note">
          <strong>Draft.</strong> This plays the library as it is now, changes that are not published included. Recordings and assets that
          are not yet reviewed play too. Nothing here reaches the apps, and the preview ends after 30 minutes. Before you publish, also check the game
          on a real phone.
        </Box>
        {answer && answer.contents.length > 1 ? (
          <Stack direction="row" sx={{ flexShrink: 0, alignItems: 'center', gap: 1 }}>
            <Label htmlFor="draft-content">Gameplay data</Label>
            <NativeSelect id="draft-content" compact value={chosen ?? answer.content.id} onChange={(event) => setChosen(event.target.value)}>
              {answer.contents.map((content) => (
                <option key={content.id} value={content.id}>
                  {content.name}
                </option>
              ))}
            </NativeSelect>
          </Stack>
        ) : null}
      </Stack>
      <PreviewBody key={chosen ?? ''} create={create} onClose={onClose} />
    </Stack>
  )
}

/** The game in its frame, with its console. `create` makes the preview; it is called once for each `create`. */
function PreviewBody({ create, onClose }: { readonly create: () => Promise<PreviewInfo>; readonly onClose: () => void }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [log, dispatch] = useReducer(previewLogReducer, initialPreviewLog)
  const frame = useRef<HTMLIFrameElement>(null)
  const consoleEnd = useRef<HTMLLIElement>(null)

  useEffect(() => {
    let active = true
    let watchdog: ReturnType<typeof setTimeout> | undefined
    create().then(
      (info) => {
        if (!active) return
        setLoad({ status: 'ready', title: info.title, orientation: info.orientation, entryUrl: info.entryUrl })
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
  }, [create])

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
    <Stack sx={{ flex: 1, height: '100%', minHeight: 0 }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1.5, borderBottom: 1, borderColor: 'divider', px: 2, py: 1.5 }}
      >
        <DialogTitle compact>{title}</DialogTitle>
        <DialogDescription visuallyHidden>Game preview with its console output</DialogDescription>
        <Stack direction="row" sx={{ flexShrink: 0, alignItems: 'center', gap: 1 }}>
          <Box
            component="span"
            role="status"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              border: 1,
              borderRadius: 999,
              px: 1.25,
              py: 0.5,
              typography: 'caption',
              fontWeight: 600,
              ...PILL[log.status],
            }}
          >
            <Box component="span" aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: DOT[log.status] }} />
            {statusLabel(log)}
          </Box>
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
        </Stack>
      </Stack>
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ flex: 1, minHeight: 0 }}>
        <Stack
          sx={{ position: 'relative', flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 1.5, p: 2.5, bgcolor: 'action.hover' }}
        >
          {load.status === 'error' || hung ? (
            <Typography role="alert" variant="body2" color="error" sx={{ maxWidth: 448, textAlign: 'center' }}>
              {load.status === 'error'
                ? load.message
                : 'The game loaded no content within 25 seconds. It may be hung (bad engine URL template, missing assets, or a blocked resource). See the console panel for details.'}
            </Typography>
          ) : null}
          {/* The frame stays after the watchdog fires, as in the POC: a slow game can still boot (T033). */}
          {load.status === 'ready' ? (
            <Box
              data-orientation={landscape ? 'landscape' : 'portrait'}
              sx={{
                position: 'relative',
                maxWidth: '100%',
                maxHeight: '100%',
                overflow: 'hidden',
                borderRadius: '38px',
                border: '12px solid',
                borderColor: 'grey.800',
                bgcolor: 'common.black',
                boxShadow: 24,
                ...(landscape ? { aspectRatio: '19.5 / 9', width: '100%' } : { aspectRatio: '9 / 19.5', height: '100%' }),
              }}
            >
              <Box
                component="iframe"
                ref={frame}
                title={`Preview: ${load.title}`}
                src={load.entryUrl}
                // Defense in depth: the same sandbox the API's CSP applies to preview entries (an opaque origin, no
                // cookies). The `allow` list matches the POC's preview frame. Its `microphone` gives a game nothing today:
                // the site's Permissions-Policy is `microphone=(self)` (Git Issue 41), and without `allow-same-origin`
                // the frame is not `self`. Adding that token would give every previewed game the microphone.
                sandbox="allow-scripts allow-pointer-lock allow-popups"
                allow="autoplay; fullscreen; microphone"
                allowFullScreen
                sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, bgcolor: 'common.black' }}
              />
            </Box>
          ) : null}
        </Stack>
        <Stack
          component="section"
          aria-label="Console"
          sx={{
            minHeight: 0,
            bgcolor: 'background.default',
            borderTop: { xs: 1, md: 0 },
            borderLeft: { xs: 0, md: 1 },
            borderColor: 'divider',
            width: { md: 384 },
          }}
        >
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: 1,
              borderColor: 'divider',
              px: 1.5,
              py: 1,
              color: 'text.secondary',
              fontSize: 11,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
            }}
          >
            <span>Console</span>
            <span>
              {log.lines.length} {log.lines.length === 1 ? 'line' : 'lines'}
            </span>
          </Stack>
          <Box
            component="ol"
            sx={{ minHeight: 0, flex: 1, overflow: 'auto', m: 0, px: 1.5, py: 1, listStyle: 'none', typography: 'mono', fontSize: 11, lineHeight: 1.6 }}
          >
            {log.lines.length === 0 ? (
              <Box component="li" sx={{ color: 'text.secondary' }}>
                Waiting for the game to boot…
              </Box>
            ) : null}
            {log.lines.map((l) => (
              <Box
                component="li"
                key={l.id}
                data-level={l.level}
                sx={{ borderBottom: 1, borderColor: 'divider', py: '1px', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', color: LINE_COLOR[l.level] }}
              >
                <Box component="span" sx={{ color: 'text.secondary', mr: 0.75 }}>
                  {l.time}
                </Box>
                {l.msg}
              </Box>
            ))}
            <li ref={consoleEnd} aria-hidden="true" />
          </Box>
        </Stack>
      </Stack>
    </Stack>
  )
}
