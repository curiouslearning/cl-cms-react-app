import Box from '@mui/material/Box'
import { useId } from 'react'

import type { App } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Row } from '@/shared/ui/layout'

import { schemaFileName } from '../model/appRules'

/** Saves `text` as a JSON file through a temporary object URL (research R6). */
function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** A JSON document, read-only and scrollable, with a download (spec 008, US3; spec 013 versions pages). */
export function JsonViewer({
  title,
  label,
  value,
  fileName,
  downloadLabel = 'Download schema',
}: {
  readonly title: string
  /** The scrollable region's accessible name. */
  readonly label: string
  readonly value: unknown
  readonly fileName: string
  readonly downloadLabel?: string
}) {
  const id = useId()
  const text = JSON.stringify(value, null, 2)
  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Button variant="outline" size="sm" onClick={() => download(text, fileName)}>
            {downloadLabel}
          </Button>
        </Box>
      </Row>
      <Box
        component="pre"
        role="region"
        aria-label={label}
        // Focusable, so keyboard users can scroll it.
        tabIndex={0}
        sx={{
          m: 0,
          p: 1.5,
          maxHeight: 360,
          overflow: 'auto',
          fontFamily: 'monospace',
          fontSize: '0.75rem',
          bgcolor: 'action.hover',
          borderRadius: 1,
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineStyle: 'solid' },
        }}
      >
        {text}
      </Box>
    </Card>
  )
}

/** The app's saved schema, read-only and scrollable, with "Download schema" (spec 008, US3 scenarios 2–3). */
export function SchemaViewer({ app }: { readonly app: Pick<App, 'name' | 'schema' | 'schemaVersion'> }) {
  return (
    <JsonViewer
      title={`Schema ${app.schemaVersion}`}
      label={`Schema of ${app.name}`}
      value={app.schema}
      fileName={schemaFileName(app.name, app.schemaVersion)}
    />
  )
}
