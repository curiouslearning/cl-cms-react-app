import { lazy, Suspense, useId } from 'react'

import type { JsonObject } from '@/shared/api'
import { Card, CardTitle } from '@/shared/ui/card'
import { Muted } from '@/shared/ui/layout'
import { LoadState } from '@/shared/ui/page'

// The editor chunk (rjsf, Ajv) loads with the preview only (research R8); the section's error boundary covers it.
const DocumentPreview = lazy(() => import('../editor').then((m) => ({ default: m.DocumentPreview })))

/**
 * The live preview of the content form (spec 013, US1 scenario 9; U6): the authoring schema of the latest check
 * without errors, rendered by the content form's own renderer. Nothing typed here is saved.
 */
export function PreviewPanel({ schema, stale }: { readonly schema: JsonObject | null; readonly stale: boolean }) {
  const id = useId()
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Preview of the content form</CardTitle>
      {schema === null ? (
        <Muted>The preview appears once the server has checked the schema without errors.</Muted>
      ) : (
        <>
          <Muted>{stale ? 'Showing the last schema without errors; your latest edits appear once they check out.' : 'What editors will see. Nothing typed here is saved.'}</Muted>
          <Suspense fallback={<LoadState />}>
            <DocumentPreview schema={schema} />
          </Suspense>
        </>
      )}
    </Card>
  )
}
