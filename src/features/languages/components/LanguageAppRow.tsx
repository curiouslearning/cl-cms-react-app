import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import ExtensionIcon from '@mui/icons-material/Extension'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState } from 'react'

import { useApi, type LanguageApp } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Code, Muted } from '@/shared/ui/layout'
import { StatusChip, type StatusTone } from '@/shared/ui/status-chip'

import { canReset, controlId, goesLiveText, stateLabel, type AppStateLabel } from '../model/appRows'
import { problemText } from '../model/problemText'

const TONES: Record<AppStateLabel, StatusTone> = { Visible: 'green', Off: 'grey', 'Not published': 'amber', Removed: 'grey' }

const ICON = 40

/** What an editor can do to a row (spec 024, US2 to US4); a read-only row gets none (AC11). */
export interface AppRowActions {
  /** A save is running: every control stays focusable (`aria-disabled`) but does nothing. */
  readonly busy: boolean
  readonly onToggle: (app: LanguageApp) => void
  readonly onRemove: (app: LanguageApp) => void
  readonly onReAdd: (app: LanguageApp) => void
  /** Saves the title as typed (the tab trims it; empty restores the default). Called only when it changed. */
  readonly onTitle: (app: LanguageApp, title: string) => void
  /** Switches the app on with its default title; it keeps its place (Git Issue 124). */
  readonly onReset: (app: LanguageApp) => void
  /** Moves an app that is not removed to `to` (0-based) in the list; `control` keeps focus on the button pressed. */
  readonly onMove: (app: LanguageApp, to: number, control?: 'move-up' | 'move-down') => void
  /** Drag and drop of the rows that are not removed (research R1); the Move buttons are the keyboard path. */
  readonly drag: {
    readonly dragged: string | null
    readonly over: string | null
    readonly onStart: (app: LanguageApp) => void
    readonly onOver: (app: LanguageApp) => void
    readonly onDrop: (app: LanguageApp) => void
    readonly onEnd: () => void
    /** The pointer left the list: no row is the drop target. */
    readonly onLeave: () => void
  }
}

/** Where a row that is not removed sits in the list (0-based), for the Move buttons. */
export interface RowPlace {
  readonly index: number
  readonly count: number
}

/** The API's limit for a title. */
const TITLE_MAX = 200

/**
 * The inline title field (spec 024 US3): Enter or leaving the field saves, Escape cancels; an unchanged value sends
 * nothing; an empty one restores the default title (D8).
 */
function TitleField({ app, onSave, onClose }: { readonly app: LanguageApp; readonly onSave: (title: string) => void; readonly onClose: () => void }) {
  const [value, setValue] = useState(app.title)
  const closed = useRef(false)
  const hint = useId()
  const finish = (save: boolean) => {
    if (closed.current) return
    closed.current = true
    const trimmed = value.trim()
    const unchanged = trimmed === app.title || (trimmed === '' && app.isDefaultTitle)
    if (save && !unchanged) onSave(trimmed)
    onClose()
  }
  return (
    <Box
      sx={{ flex: '1 1 14rem', maxWidth: '24rem' }}
      // Leaving the field saves. On the wrapper: the shared Input's field does not pass `onBlur` on (React's blur bubbles).
      onBlur={() => finish(true)}
    >
      <Input
        aria-label={`Title of ${app.title}`}
        aria-describedby={hint}
        maxLength={TITLE_MAX}
        value={value}
        // The field opens on the person's own click on "Edit title", so moving focus into it is expected.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            finish(true)
          } else if (event.key === 'Escape') {
            event.preventDefault()
            finish(false)
          }
        }}
      />
      <Muted id={hint}>Enter saves, Escape cancels. Leave it empty for the default title: {app.defaultTitle}.</Muted>
    </Box>
  )
}

/** The chosen language pack's icon, or a placeholder when it has none or it fails to load. */
function AppIcon({ app }: { readonly app: LanguageApp }) {
  const api = useApi()
  const [broken, setBroken] = useState(false)
  const lang = app.packs.find((p) => p.kind === 'lang')
  const tile = { width: ICON, height: ICON, borderRadius: 1, flex: 'none' }
  if (!app.hasIcon || lang === undefined || broken) {
    return (
      <Box aria-hidden sx={{ ...tile, display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
        <ExtensionIcon fontSize="small" />
      </Box>
    )
  }
  return <Box component="img" src={api.content.iconUrl(lang.id)} alt="" onError={() => setBroken(true)} sx={{ ...tile, objectFit: 'cover' }} />
}

/**
 * One app of a language (spec 024 AC2): icon, title (default or edited), engine and book, the pack versions that go
 * live, its state and its problems in plain words. An off app is greyed and keeps its place (AC3). Editors get its
 * controls: the on/off switch and Remove, or Re-add for a removed app.
 */
export function LanguageAppRow({
  app,
  actions,
  onPlay,
  place = null,
}: {
  readonly app: LanguageApp
  readonly actions: AppRowActions | null
  /** Plays the game with the library as it is now (Git Issue 57). It changes nothing, so every staff role has it; a removed game doesn't. */
  readonly onPlay?: (app: LanguageApp) => void
  /** Null in the "Removed" section: removed apps have no place in the order. */
  readonly place?: RowPlace | null
}) {
  const label = stateLabel(app)
  const dimmed = app.state !== 'on'
  const goesLive = goesLiveText(app)
  const busy = actions?.busy === true
  const drag = actions && place ? actions.drag : null
  const dropTarget = drag !== null && drag.dragged !== null && drag.over === app.appKey && drag.dragged !== app.appKey
  const [editing, setEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  // Once the field closes (saved or cancelled), focus goes back to "Edit title".
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus()
    wasEditing.current = editing
  }, [editing])
  return (
    <Box
      component="li"
      aria-label={app.title}
      // Not while its title is edited: a draggable ancestor keeps the mouse from placing the caret in the field (T014).
      draggable={drag !== null && !busy && !editing ? true : undefined}
      onDragStart={
        drag
          ? (event: React.DragEvent) => {
              event.dataTransfer.setData('text/plain', app.appKey)
              event.dataTransfer.effectAllowed = 'move'
              drag.onStart(app)
            }
          : undefined
      }
      onDragOver={
        drag
          ? (event: React.DragEvent) => {
              if (drag.dragged === null) return
              // Allows the drop here.
              event.preventDefault()
              drag.onOver(app)
            }
          : undefined
      }
      onDrop={
        drag
          ? (event: React.DragEvent) => {
              event.preventDefault()
              drag.onDrop(app)
            }
          : undefined
      }
      onDragEnd={drag ? () => drag.onEnd() : undefined}
      sx={{
        outline: dropTarget ? 2 : 0,
        outlineStyle: dropTarget ? 'dashed' : undefined,
        outlineColor: 'primary.main',
        outlineOffset: -2,
        opacity: drag !== null && drag.dragged === app.appKey ? 0.6 : undefined,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1.5,
        alignItems: 'flex-start',
        py: 1.5,
        px: 1,
        borderTop: 1,
        borderColor: 'divider',
        '&:first-of-type': { borderTop: 0 },
        bgcolor: dimmed ? 'action.hover' : undefined,
      }}
    >
      {drag ? (
        <Box aria-hidden title="Drag to reorder" sx={{ alignSelf: 'center', color: 'text.secondary', cursor: busy ? 'default' : 'grab', display: 'flex' }}>
          <DragIndicatorIcon fontSize="small" />
        </Box>
      ) : null}
      <AppIcon app={app} />
      <Stack sx={{ minWidth: 0, flex: '1 1 16rem', gap: 0.25 }}>
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {editing && actions ? (
            <TitleField app={app} onSave={(title) => actions.onTitle(app, title)} onClose={() => setEditing(false)} />
          ) : (
            <Typography component="span" sx={{ fontWeight: 600, color: dimmed ? 'text.secondary' : 'text.primary' }}>
              {app.title}
            </Typography>
          )}
          <Muted>{app.isDefaultTitle ? 'Default title' : `Edited title (default: ${app.defaultTitle})`}</Muted>
          <StatusChip tone={TONES[label]}>{label}</StatusChip>
        </Stack>
        <Muted>
          Engine <Code>{app.engineSlug}</Code>
          {app.bookSlug === null ? null : (
            <>
              {' · '}Book <Code>{app.bookSlug}</Code>
            </>
          )}
          {goesLive === null ? null : ` · Goes live: ${goesLive}`}
        </Muted>
        {app.problems.length > 0 ? (
          <Box component="ul" aria-label={`Problems of ${app.title}`} sx={{ m: 0, pl: 2.5, color: 'error.main', typography: 'body2' }}>
            {app.problems.map((problem, i) => (
              // A problem has no id; its text and place are stable for one answer.
              <li key={`${problem.code}-${String(i)}`}>{problemText(problem, app.engineSlug)}</li>
            ))}
          </Box>
        ) : null}
      </Stack>
      {onPlay ? (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Play draft of ${app.title}`}
          title="Play this game with the library as it is now, before it is published"
          onClick={() => onPlay(app)}
        >
          Play draft
        </Button>
      ) : null}
      {actions ? (
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {app.state === 'removed' ? (
            <Button
              variant="outline"
              size="sm"
              aria-disabled={busy || undefined}
              aria-label={`Re-add ${app.title}`}
              data-app-control={controlId(app, 're-add')}
              onClick={() => {
                if (!busy) actions.onReAdd(app)
              }}
            >
              Re-add
            </Button>
          ) : (
            <>
              {/* The visible label is the first word of the switch's name (WCAG 2.5.3 label in name, T011). */}
              <FormControlLabel
                label="Show"
                control={
                  <Switch
                    checked={app.state === 'on'}
                    onChange={() => {
                      if (!busy) actions.onToggle(app)
                    }}
                    slotProps={{
                      input: {
                        'aria-label': `Show ${app.title}`,
                        'aria-disabled': busy || undefined,
                        // @ts-expect-error -- a data attribute is not in the input props' type; MUI passes it to the <input>.
                        'data-app-control': controlId(app, 'toggle'),
                      },
                    }}
                  />
                }
              />
              {place ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-disabled={busy || place.index === 0 || undefined}
                    aria-label={`Move ${app.title} up`}
                    data-app-control={controlId(app, 'move-up')}
                    onClick={() => {
                      if (!busy && place.index > 0) actions.onMove(app, place.index - 1, 'move-up')
                    }}
                  >
                    <ArrowUpwardIcon fontSize="small" aria-hidden />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-disabled={busy || place.index === place.count - 1 || undefined}
                    aria-label={`Move ${app.title} down`}
                    data-app-control={controlId(app, 'move-down')}
                    onClick={() => {
                      if (!busy && place.index < place.count - 1) actions.onMove(app, place.index + 1, 'move-down')
                    }}
                  >
                    <ArrowDownwardIcon fontSize="small" aria-hidden />
                  </Button>
                </>
              ) : null}
              {editing ? null : (
                <Button
                  ref={editButton}
                  variant="outline"
                  size="sm"
                  aria-disabled={busy || undefined}
                  aria-label={`Edit title of ${app.title}`}
                  data-app-control={controlId(app, 'edit-title')}
                  onClick={() => {
                    if (!busy) setEditing(true)
                  }}
                >
                  Edit title
                </Button>
              )}
              {canReset(app) ? (
                <Button
                  variant="outline"
                  size="sm"
                  aria-disabled={busy || undefined}
                  aria-label={`Reset ${app.title}`}
                  title="Switch this app on with its default title; it keeps its place"
                  data-app-control={controlId(app, 'reset')}
                  onClick={() => {
                    if (!busy) actions.onReset(app)
                  }}
                >
                  Reset
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                aria-disabled={busy || undefined}
                aria-label={`Remove ${app.title}`}
                data-app-control={controlId(app, 'remove')}
                onClick={() => {
                  if (!busy) actions.onRemove(app)
                }}
              >
                Remove
              </Button>
            </>
          )}
        </Stack>
      ) : null}
    </Box>
  )
}
