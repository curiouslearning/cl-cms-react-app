import Box from '@mui/material/Box'
import Form from '@rjsf/mui'
import type { ValidatorType } from '@rjsf/utils'
import { useCallback, useMemo } from 'react'

import type { JsonObject, ValidationIssue } from '@/shared/api'

import { routeIssues } from '../model/documentIssues'
import { CollectionField } from './CollectionField'
import { FORM_FIELDS, FORM_TEMPLATES, FORM_UI, FORM_WIDGETS } from './formSettings'
import { documentLayout, formSchema, toErrorSchema } from './schemaTools'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Problems and the document they are about: they are routed against it, not against later edits. */
export interface ProblemSnapshot {
  readonly issues: readonly ValidationIssue[]
  readonly document: unknown
}

const NO_PROBLEMS: ProblemSnapshot = { issues: [], document: null }

export interface DocumentFormProps {
  /** The app's saved schema. */
  readonly schema: JsonObject
  /** The rjsf validator for that schema (one per schema, `createFormValidator`). */
  readonly validator: ValidatorType
  readonly document: unknown
  /** Applies a change to the document (functional, so collection rows keep stable callbacks). */
  readonly onChange: (update: (document: unknown) => unknown) => void
  /** Problems to show on the fields (browser check or server 422), with the document they were found in. */
  readonly problems: ProblemSnapshot | null
  readonly readonly: boolean
}

/**
 * The Form tab (spec 008, US4 scenarios 15–16, 20–21; research R19): a form generated from the app's schema by
 * react-jsonschema-form. The document's top-level arrays of objects are collections of separately-formed, closed
 * items; the rest is one root form. Problems show on their fields.
 */
export function DocumentForm({ schema, validator, document, onChange, problems, readonly }: DocumentFormProps) {
  // Derived once per schema: rjsf compares schemas by identity, and the split walks the schema (research R19).
  const rjsfSchema = useMemo(() => formSchema(schema), [schema])
  const layout = useMemo(() => documentLayout(rjsfSchema), [rjsfSchema])
  const splittable = layout.collections.length > 0 && isRecord(document)
  const keys = useMemo(() => (splittable ? layout.collections.map((c) => c.key) : []), [splittable, layout])
  // Problems change on save, not on keystrokes: routed once, against the document as it was then.
  const routed = useMemo(() => {
    const { issues, document: checked } = problems ?? NO_PROBLEMS
    return routeIssues(issues, checked, keys)
  }, [problems, keys])
  const rootErrors = useMemo(() => toErrorSchema(routed.root), [routed])

  const rootData = useMemo(() => {
    if (!splittable || !isRecord(document)) return document
    return Object.fromEntries(Object.entries(document).filter(([key]) => !keys.includes(key)))
  }, [splittable, document, keys])

  const onRootChange = useCallback(
    (data: unknown) =>
      onChange((doc) => {
        if (!splittable || !isRecord(doc) || !isRecord(data)) return data
        const kept = Object.fromEntries(Object.entries(doc).filter(([key]) => keys.includes(key)))
        return { ...data, ...kept }
      }),
    [onChange, splittable, keys],
  )

  const collectionChange = useCallback(
    (key: string) => (update: (items: readonly unknown[]) => readonly unknown[]) =>
      onChange((doc) => {
        if (!isRecord(doc)) return doc
        const items = doc[key]
        return { ...doc, [key]: update(Array.isArray(items) ? items : []) }
      }),
    [onChange],
  )
  const collectionHandlers = useMemo(
    () => new Map(layout.collections.map((c) => [c.key, collectionChange(c.key)])),
    [layout, collectionChange],
  )

  return (
    <Box>
      <Form
        tagName="div"
        schema={splittable ? layout.rootSchema : rjsfSchema}
        validator={validator}
        formData={rootData}
        uiSchema={FORM_UI}
        templates={FORM_TEMPLATES}
        widgets={FORM_WIDGETS}
        fields={FORM_FIELDS}
        readonly={readonly}
        showErrorList={false}
        noHtml5Validate
        extraErrors={rootErrors}
        onChange={(event) => onRootChange(event.formData)}
      />
      {splittable && isRecord(document)
        ? layout.collections.map((collection) => {
            const items = document[collection.key]
            const onItems = collectionHandlers.get(collection.key)
            return onItems ? (
              <CollectionField
                key={collection.key}
                collection={collection}
                items={Array.isArray(items) ? items : []}
                validator={validator}
                issues={routed.collections.get(collection.key)}
                readonly={readonly}
                onChange={onItems}
              />
            ) : null
          })
        : null}
    </Box>
  )
}
