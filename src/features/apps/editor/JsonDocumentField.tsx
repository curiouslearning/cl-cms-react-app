import OutlinedInput from '@mui/material/OutlinedInput'
import { useId, useImperativeHandle, useRef, useState, type ChangeEvent, type Ref } from 'react'

import { errorMessage } from '@/shared/api'
import { fileText } from '@/shared/lib/fileText'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted, Row } from '@/shared/ui/layout'

/** Reads and replaces the editor's text without re-rendering on every keystroke (research R4). */
export interface JsonDocumentHandle {
  getText(): string
  setText(text: string): void
}

export interface JsonDocumentFieldProps {
  readonly ref?: Ref<JsonDocumentHandle>
  /** The text shown when the field mounts. */
  readonly initialText: string
  readonly readOnly: boolean
  /** A problem with the text (for example the parser's message), shown under the field. */
  readonly problem?: string | null
  /** Told after "Load from file" replaced the text. */
  readonly onLoaded?: () => void
}

const ROWS = 24

/**
 * The document as JSON text (spec 008, US4; research R4): an uncontrolled, fixed-height text field (no autosize, no
 * per-keystroke React work, so 2 MB stay responsive) and "Load from file", which replaces the text. Nothing is sent
 * until the page saves.
 */
export function JsonDocumentField({ ref, initialText, readOnly, problem = null, onLoaded }: JsonDocumentFieldProps) {
  const id = useId()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [loadProblem, setLoadProblem] = useState<string | null>(null)
  useImperativeHandle(ref, () => ({
    getText: () => textarea.current?.value ?? initialText,
    setText: (text) => {
      if (textarea.current) textarea.current.value = text
    },
  }))

  const load = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0]
    // Lets the same file be picked again.
    event.target.value = ''
    if (!picked) return
    setLoadProblem(null)
    try {
      const text = await fileText(picked)
      if (textarea.current) textarea.current.value = text
      onLoaded?.()
    } catch (error) {
      setLoadProblem(`Couldn't read the file: ${errorMessage(error)}`)
    }
  }

  const shown = problem ?? loadProblem
  return (
    <Field>
      <Row>
        <Label htmlFor={`${id}-json`}>Document (JSON)</Label>
        {readOnly ? null : (
          <>
            <input ref={file} type="file" hidden accept=".json,application/json" aria-label="Choose a JSON file" onChange={(e) => void load(e)} />
            <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}>
              Load from file
            </Button>
          </>
        )}
      </Row>
      <OutlinedInput
        multiline
        // A fixed row count renders a plain textarea, without MUI's autosize measuring the text on every change.
        rows={ROWS}
        fullWidth
        size="small"
        inputRef={textarea}
        id={`${id}-json`}
        defaultValue={initialText}
        readOnly={readOnly}
        inputProps={{
          spellCheck: false,
          autoCapitalize: 'off',
          autoCorrect: 'off',
          'aria-invalid': shown ? true : undefined,
          'aria-describedby': shown ? `${id}-problem` : undefined,
        }}
        sx={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}
      />
      {shown ? <ErrorText id={`${id}-problem`}>{shown}</ErrorText> : readOnly ? <Muted>Read-only.</Muted> : null}
    </Field>
  )
}
