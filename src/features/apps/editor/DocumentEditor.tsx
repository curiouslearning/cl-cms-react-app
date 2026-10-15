import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'

import type { JsonObject, ValidationIssue } from '@/shared/api'
import { Muted } from '@/shared/ui/layout'
import { Notice } from '@/shared/ui/notice'

import { parseDocument } from '../model/documentText'
import { CmsOptionsNote, CmsOptionsProvider } from './cmsOptions'
import { DocumentForm, type ProblemSnapshot } from './DocumentForm'
import { JsonDocumentField, type JsonDocumentHandle } from './JsonDocumentField'
import { createFormValidator, formSchema, schemaDefaults, validateDocument } from './schemaTools'

/** What the page sends, after the browser's check (research R15, R18). */
export type DocumentCheckResult =
  /** The JSON tab's text isn't JSON; the editor shows the parser's message. */
  | { readonly kind: 'invalid-json' }
  | {
      readonly kind: 'checked'
      readonly document: unknown
      /** The schema's problems with the document; nothing may be sent while there are any. */
      readonly issues: readonly ValidationIssue[]
      /** Set when the schema couldn't be compiled in the browser: the document goes to the server unchecked. */
      readonly unchecked: string | null
    }

export interface DocumentEditorHandle {
  /** The current document (from either tab), checked against the app's schema. */
  check(): DocumentCheckResult
}

export interface DocumentEditorProps {
  readonly ref?: Ref<DocumentEditorHandle>
  /** The app's saved schema. */
  readonly schema: JsonObject
  /** The content's language (`''` = none chosen): the pickers offer its CMS graphemes and words (spec 009). */
  readonly langCode: string
  /** The saved document, or `undefined` for a new content, which starts from the schema's defaults (research R20). */
  readonly initialDocument: unknown
  readonly readOnly: boolean
  /** Problems to show on the Form tab's fields. */
  readonly problems: ProblemSnapshot | null
  /** Told when the JSON tab's text or a loaded file replaced the document: shown problems are about the old one. */
  readonly onReplaced?: () => void
}

type TabName = 'form' | 'json'

/**
 * The content's document (spec 008, US4 scenarios 7–9, 15–21; research R18): a Form tab generated from the app's
 * schema and a JSON tab, over the same document. Switching carries the document over; text that isn't JSON keeps the
 * editor on the JSON tab.
 */
export function DocumentEditor({ ref, schema, langCode, initialDocument, readOnly, problems, onReplaced }: DocumentEditorProps) {
  const id = useId()
  // One rjsf validator per editor, and the page mounts one editor per app schema (keyed by app and version; R14).
  const [validator] = useState(createFormValidator)
  const compiled = useMemo(() => validateDocument(schema, null), [schema])
  const [document, setDocument] = useState<unknown>(() =>
    initialDocument === undefined ? schemaDefaults(validator, formSchema(schema)) : initialDocument,
  )
  const [tab, setTab] = useState<TabName>(compiled.ok ? 'form' : 'json')
  const [jsonProblem, setJsonProblem] = useState<string | null>(null)
  const json = useRef<JsonDocumentHandle>(null)
  // The JSON tab's text as the document last had it (when the tab opened, a file was loaded or the text was taken as
  // the document): an unchanged text doesn't replace the document.
  const [jsonOpenedWith, setJsonOpenedWith] = useState('')

  /** The document as the active tab has it; on the JSON tab, the parsed text (or the parser's message). */
  const current = (): { ok: true; value: unknown } | { ok: false } => {
    if (tab === 'form') return { ok: true, value: document }
    const text = json.current?.getText() ?? ''
    const parsed = parseDocument(text)
    if (!parsed.ok) {
      setJsonProblem(parsed.problem)
      return { ok: false }
    }
    setJsonProblem(null)
    if (text !== jsonOpenedWith) {
      onReplaced?.()
      // This text is now the document: problems found in it from here on (a save) are about it (T030).
      setJsonOpenedWith(text)
    }
    setDocument(parsed.value)
    return { ok: true, value: parsed.value }
  }

  useImperativeHandle(ref, () => ({
    check: () => {
      const value = current()
      if (!value.ok) return { kind: 'invalid-json' }
      const checked = validateDocument(schema, value.value)
      return checked.ok
        ? { kind: 'checked', document: value.value, issues: checked.issues, unchecked: null }
        : { kind: 'checked', document: value.value, issues: [], unchecked: checked.problem }
    },
  }))

  const switchTo = (next: TabName) => {
    if (next === tab) return
    if (next === 'form' && !current().ok) return
    if (next === 'json') setJsonOpenedWith(JSON.stringify(document, null, 2))
    setTab(next)
  }

  return (
    <CmsOptionsProvider schema={schema} langCode={langCode} readOnly={readOnly}>
      <Tabs value={tab} onChange={(_, next: TabName) => switchTo(next)} aria-label="Document editor">
        <Tab label="Form" value="form" id={`${id}-tab-form`} aria-controls={`${id}-panel`} disabled={!compiled.ok} />
        <Tab label="JSON" value="json" id={`${id}-tab-json`} aria-controls={`${id}-panel`} />
      </Tabs>
      <Box role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} sx={{ pt: 2 }}>
        {tab === 'json' ? (
          <JsonDocumentField
            ref={json}
            initialText={jsonOpenedWith || JSON.stringify(document, null, 2)}
            readOnly={readOnly}
            problem={jsonProblem}
            onLoaded={() => {
              setJsonProblem(null)
              onReplaced?.()
              setJsonOpenedWith(json.current?.getText() ?? '')
            }}
          />
        ) : compiled.ok ? (
          <>
            <CmsOptionsNote />
            <DocumentForm
              schema={schema}
              validator={validator}
              document={document}
              onChange={setDocument}
              problems={problems}
              readonly={readOnly}
            />
          </>
        ) : null}
        {compiled.ok ? null : (
          <Box sx={{ mt: 1 }}>
            <Notice tone="info" role="note">
              {compiled.problem} Edit the document as JSON; the server checks it when you save.
            </Notice>
          </Box>
        )}
        {tab === 'form' && compiled.ok ? <Muted>Problems are checked when you save.</Muted> : null}
      </Box>
    </CmsOptionsProvider>
  )
}
