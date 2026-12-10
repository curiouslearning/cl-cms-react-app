import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import ToggleButton from '@mui/material/ToggleButton'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { LanguageSelector, RequireLanguage, useCurrentLanguage } from '@/features/current-language'
import { errorMessage, useApi, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { FilterBar } from '@/shared/ui/filter-bar'
import { Code, Muted, VisuallyHidden } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { StatusChip } from '@/shared/ui/status-chip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import {
  count,
  ROW_STATES,
  rowState,
  rowsOf,
  saveTextFile,
  showOf,
  SOURCE_LANGUAGE,
  STATE_LABEL,
  STATE_TONE,
  type RowState,
  type Show,
  type UiTextRow,
} from '../model/uiText'
import { ExactText } from './ExactText'
import { ImportDialog } from './ImportDialog'
import { UiTextAuditPanel } from './UiTextAuditPanel'
import { UiTextDialog } from './UiTextDialog'

const DESCRIPTION = 'The parent app’s own words (its buttons, titles and messages): English first, and each language’s translation of them.'

function UiTextHeader({ actions }: { readonly actions?: ReactNode }) {
  return <PageHeader eyebrow={<LanguageSelector />} title="UI text" description={DESCRIPTION} {...(actions ? { actions } : {})} />
}

/**
 * `/ui-text` (Git Issue #43): the parent app's UI text for the chosen language. English lists the app's strings in its
 * file's order, with the import of its English file; any other language shows each English string beside its
 * translation and the translation's state, filtered with `?show=`. The Audit tab (`?tab=audit`) counts every language's
 * translations; the download is the chosen language's file for the app.
 */
export function UiTextPage() {
  const current = useCurrentLanguage()
  const code = current.status === 'ready' ? current.language?.code : undefined
  const [, setParams] = useSearchParams()
  const shownCode = useRef(code)
  // Set when the audit opens another language with a state picked, which that switch keeps.
  const keepShow = useRef(false)
  useEffect(() => {
    if (code === shownCode.current) return
    const switched = shownCode.current !== undefined
    shownCode.current = code
    if (keepShow.current) {
      keepShow.current = false
      return
    }
    // Another language picked in the header shows all its strings again.
    if (switched) {
      setParams(
        (params) => {
          const next = new URLSearchParams(params)
          next.delete('show')
          return next
        },
        { replace: true },
      )
    }
  }, [code, setParams])
  if (current.status === 'ready' && current.language) {
    const { choose } = current
    const chooseKeepingShow = (next: string) => {
      if (next !== code) keepShow.current = true
      choose(next)
    }
    return <UiTexts key={current.language.code} language={current.language} choose={chooseKeepingShow} />
  }
  // Loading, failed or no language: the heading and picker stay, with what stands in for the page.
  return (
    <>
      <UiTextHeader />
      <RequireLanguage>{() => null}</RequireLanguage>
    </>
  )
}

/** The dialog that is open: the import, adding an English string, or one row's string or translation. */
type Open = { readonly kind: 'import' } | { readonly kind: 'add' } | { readonly kind: 'row'; readonly row: UiTextRow } | null

type TabId = 'strings' | 'audit'

interface UiTextsProps {
  readonly language: Language
  /** Makes another language the current one (from the audit). */
  readonly choose: (code: string) => void
}

function UiTexts({ language, choose }: UiTextsProps) {
  const api = useApi()
  const toast = useToast()
  const editable = canEdit(useCurrentUser().role)
  const source = language.code === SOURCE_LANGUAGE
  const [params, setParams] = useSearchParams()
  const tab: TabId = params.get('tab') === 'audit' ? 'audit' : 'strings'
  const show = showOf(params.get('show'))
  const base = useId()
  const rows = useAsync(async () => {
    const english = await api.uiTexts.list(SOURCE_LANGUAGE)
    return rowsOf(english, source ? english : await api.uiTexts.list(language.code))
  }, [api, language.code, source])
  const [open, setOpen] = useState<Open>(null)
  const [downloading, setDownloading] = useState(false)
  const close = () => setOpen(null)
  const reload = rows.reload
  const fileName = `${language.code}.json`

  const download = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      const file = await api.uiTexts.exportFile(language.code)
      saveTextFile(file.text, file.fileName)
    } catch (failure) {
      toast.show(`Couldn't download ${fileName}: ${errorMessage(failure)}`, 'error')
    } finally {
      setDownloading(false)
    }
  }

  // From the audit: that language's strings, showing the ones in the state picked.
  const pick = (code: string, state: RowState) => {
    setParams({ show: state })
    choose(code)
  }

  const actions = (
    <>
      <Button variant="outline" onClick={() => void download()} aria-disabled={downloading || undefined}>
        Download {fileName}
      </Button>
      {editable && source ? (
        <>
          <Button variant="outline" onClick={() => setOpen({ kind: 'add' })}>
            Add a string
          </Button>
          <Button onClick={() => setOpen({ kind: 'import' })}>Import English file</Button>
        </>
      ) : null}
    </>
  )

  return (
    <>
      <UiTextHeader actions={actions} />
      {editable ? null : (
        <Box sx={{ mb: 1.5 }}>
          <Muted>Contributors have read-only access to UI text.</Muted>
        </Box>
      )}
      <Tabs
        value={tab}
        onChange={(_event, next: TabId) => setParams(next === 'strings' ? {} : { tab: next })}
        aria-label="UI text sections"
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="strings" label="Strings" id={`${base}-tab-strings`} aria-controls={`${base}-panel`} sx={{ textTransform: 'none' }} />
        <Tab value="audit" label="Audit" id={`${base}-tab-audit`} aria-controls={`${base}-panel`} sx={{ textTransform: 'none' }} />
      </Tabs>
      <Box role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${tab}`}>
        {tab === 'audit' ? (
          <UiTextAuditPanel onPick={pick} />
        ) : (
          <>
            {open?.kind === 'import' ? <ImportDialog onClose={close} onImported={reload} /> : null}
            {open?.kind === 'add' ? <UiTextDialog language={language} onClose={close} onChanged={reload} /> : null}
            {open?.kind === 'row' ? <UiTextDialog language={language} row={open.row} onClose={close} onChanged={reload} /> : null}
            {rows.status === 'loading' ? <LoadState /> : null}
            {rows.status === 'error' ? <LoadFailure message={`Couldn't load the UI text: ${errorMessage(rows.error)}`} onRetry={reload} /> : null}
            {rows.status === 'ready' ? (
              <Strings
                language={language}
                rows={rows.data}
                editable={editable}
                show={show}
                onShow={(next) => setParams(next === 'all' ? {} : { show: next })}
                onOpen={(row) => setOpen({ kind: 'row', row })}
              />
            ) : null}
          </>
        )}
      </Box>
    </>
  )
}

interface StringsProps {
  readonly language: Language
  readonly rows: readonly UiTextRow[]
  readonly editable: boolean
  /** A translation's list shows every string or the ones in one state. */
  readonly show: Show
  readonly onShow: (show: Show) => void
  readonly onOpen: (row: UiTextRow) => void
}

function Strings({ language, rows, editable, show, onShow, onOpen }: StringsProps) {
  const source = language.code === SOURCE_LANGUAGE
  if (rows.length === 0) {
    return (
      <Muted>
        {source
          ? 'No UI text yet. Import the parent app’s English file (en.json) to add its strings.'
          : 'No English UI text yet. Choose English and import the parent app’s English file first.'}
      </Muted>
    )
  }
  const translated = rows.filter((row) => row.own !== null).length
  const visible = source || show === 'all' ? rows : rows.filter((row) => rowState(row) === show)
  return (
    <>
      <Box sx={{ mb: 1 }}>
        <Muted>{source ? count(rows.length, 'string') : `${String(translated)} of ${count(rows.length, 'string')} translated`}</Muted>
      </Box>
      {source ? null : <StateFilter rows={rows} value={show} onChange={onShow} />}
      {visible.length === 0 && show !== 'all' ? (
        <Muted>
          No {STATE_LABEL[show].toLowerCase()} strings in {language.displayName}.
        </Muted>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Key</TableHead>
              <TableHead>English</TableHead>
              {source ? null : <TableHead>{language.displayName}</TableHead>}
              {source ? null : <TableHead>State</TableHead>}
              <TableHead>Recording</TableHead>
              {editable ? (
                <TableHead>
                  <VisuallyHidden>Actions</VisuallyHidden>
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row) => (
              <TableRow key={row.uiKey}>
                <TableCell>
                  <Code>{row.uiKey}</Code>
                </TableCell>
                <TableCell>
                  <ExactText lang={SOURCE_LANGUAGE} text={row.english.text} />
                </TableCell>
                {source ? null : <TableCell>{row.own ? <ExactText lang={language.code} text={row.own.text} /> : <Muted>Not translated</Muted>}</TableCell>}
                {source ? null : (
                  <TableCell>
                    <StatusChip tone={STATE_TONE[rowState(row)]}>{STATE_LABEL[rowState(row)]}</StatusChip>
                  </TableCell>
                )}
                <TableCell>{row.own?.hasAudio ? 'Recorded' : <Muted>None</Muted>}</TableCell>
                {editable ? (
                  <TableCell>
                    <Button variant="outline" size="sm" aria-label={`${row.own ? 'Edit' : 'Translate'} ${row.uiKey}`} onClick={() => onOpen(row)}>
                      {row.own ? 'Edit' : 'Translate'}
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  )
}

/** "All" plus one chip per state, with their counts: a group of toggle buttons, one pressed at a time. */
function StateFilter({ rows, value, onChange }: { readonly rows: readonly UiTextRow[]; readonly value: Show; readonly onChange: (show: Show) => void }) {
  const chips: { readonly value: Show; readonly label: string; readonly count: number }[] = [
    { value: 'all', label: 'All', count: rows.length },
    ...ROW_STATES.map((state) => ({ value: state, label: STATE_LABEL[state], count: rows.filter((row) => rowState(row) === state).length })),
  ]
  return (
    <FilterBar label="Show">
      {chips.map((chip) => (
        <ToggleButton
          key={chip.value}
          value={chip.value}
          selected={chip.value === value}
          size="small"
          onChange={() => onChange(chip.value)}
          sx={{ textTransform: 'none', borderRadius: 4, px: 1.5, py: 0.25 }}
        >
          {chip.label} ({chip.count})
        </ToggleButton>
      ))}
    </FilterBar>
  )
}
