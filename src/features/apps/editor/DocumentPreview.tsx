import type { ValidatorType } from '@rjsf/utils'
import { useState } from 'react'

import type { JsonObject } from '@/shared/api'
import { Notice } from '@/shared/ui/notice'

import { CmsOptionsNote, CmsOptionsProvider } from './cmsOptions'
import { DocumentForm } from './DocumentForm'
import { createFormValidator, formSchema, schemaDefaults, validateDocument } from './schemaTools'

export interface DocumentPreviewProps {
  /** The authoring schema compiled by the server's latest successful check. */
  readonly schema: JsonObject
}

/**
 * The content form as editors will see it (spec 013, US1 scenario 9; research R8): the content page's own form and
 * pickers over `schema`, with no content language. Its document starts from the schema's defaults, is kept while the
 * schema changes (the form drops what no longer fits) and is never saved.
 */
export function DocumentPreview({ schema }: DocumentPreviewProps) {
  // A fresh validator per schema (rjsf caches compiled schemas per validator).
  const [validators] = useState(() => new WeakMap<JsonObject, ValidatorType>())
  let validator = validators.get(schema)
  if (!validator) {
    validator = createFormValidator()
    validators.set(schema, validator)
  }
  const formValidator = validator
  const [document, setDocument] = useState<unknown>(() => schemaDefaults(formValidator, formSchema(schema)))
  const compiled = validateDocument(schema, null)
  return (
    <CmsOptionsProvider schema={schema} langCode="">
      {compiled.ok ? (
        <>
          <CmsOptionsNote />
          <DocumentForm schema={schema} validator={formValidator} document={document} onChange={setDocument} problems={null} readonly={false} />
        </>
      ) : (
        <Notice tone="info" role="note">
          {compiled.problem} The preview can’t show this schema yet.
        </Notice>
      )}
    </CmsOptionsProvider>
  )
}
