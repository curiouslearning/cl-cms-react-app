import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import { useId, type ReactNode } from 'react'

import type { Definition, DefinitionNode } from '@/shared/api'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Field, Muted } from '@/shared/ui/layout'
import { Textarea } from '@/shared/ui/textarea'

import { patchField, updateNode, type Row } from '../model/definition'

/** `node` with its title or description set, or removed when empty. */
function withNote(node: DefinitionNode, key: 'title' | 'description', value: string): DefinitionNode {
  if (node.type === 'raw') return node
  const { [key]: _old, ...rest } = node
  return value === '' ? rest : { ...rest, [key]: value }
}

export interface RowSettingsProps {
  readonly definition: Definition
  readonly row: Row
  readonly readOnly?: boolean
  readonly onChange: (definition: Definition) => void
  /** The node's type-specific settings (task T017). */
  readonly children?: ReactNode
}

/**
 * The selected row's common settings (spec 013, US1 scenarios 3, 6): a field's key, kept exactly as typed (spaces and
 * any casing), and its required flag; every node's title and description. A `raw` fragment is shown read-only.
 */
export function RowSettings({ definition, row, readOnly = false, onChange, children }: RowSettingsProps) {
  const id = useId()
  const { node, field } = row
  return (
    <Stack sx={{ gap: 1.5 }}>
      {field ? (
        <>
          <Field>
            <Label htmlFor={`${id}-key`}>Key</Label>
            <Input
              id={`${id}-key`}
              value={field.value.key}
              readOnly={readOnly}
              aria-describedby={`${id}-key-hint`}
              onChange={(event) => onChange(patchField(definition, field.place, { key: event.target.value }))}
            />
            <Muted id={`${id}-key-hint`}>The name in the documents, exactly as typed: spaces and capitals count.</Muted>
          </Field>
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Checkbox
                size="small"
                checked={field.value.required}
                disabled={readOnly}
                onChange={(event) => onChange(patchField(definition, field.place, { required: event.target.checked }))}
              />
            }
            label="Required"
          />
        </>
      ) : null}
      {node.type === 'raw' ? (
        <Field>
          <Muted>Imported as is: this fragment is kept exactly as the imported schema had it. Delete it, or choose a type to replace it.</Muted>
          <Box
            component="pre"
            sx={{ m: 0, p: 1, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {JSON.stringify(node.schema, null, 2)}
          </Box>
        </Field>
      ) : (
        <>
          <Field>
            <Label htmlFor={`${id}-title`}>Title</Label>
            <Input
              id={`${id}-title`}
              value={node.title ?? ''}
              readOnly={readOnly}
              onChange={(event) => onChange(updateNode(definition, row.pointer, (n) => withNote(n, 'title', event.target.value)))}
            />
          </Field>
          <Field>
            <Label htmlFor={`${id}-description`}>Description</Label>
            <Textarea
              id={`${id}-description`}
              rows={2}
              value={node.description ?? ''}
              readOnly={readOnly}
              onChange={(event) => onChange(updateNode(definition, row.pointer, (n) => withNote(n, 'description', event.target.value)))}
            />
          </Field>
        </>
      )}
      {children}
    </Stack>
  )
}
