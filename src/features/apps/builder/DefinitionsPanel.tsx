import Stack from '@mui/material/Stack'
import { useId, useState } from 'react'

import type { Definition } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'

import { addDefinition, definitionNameProblem, definitionPointer, deleteDefinition, renameDefinition } from '../model/definition'

function DefinitionRow({
  name,
  definition,
  onChange,
  onSelect,
}: {
  readonly name: string
  readonly definition: Definition
  readonly onChange: (definition: Definition, selected?: string) => void
  readonly onSelect: (pointer: string) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState(name)
  const problem = draft === name ? null : definitionNameProblem(draft, definition, name)
  return (
    <Stack component="li" sx={{ gap: 0.5 }}>
      <Label htmlFor={id}>Name of definition “{name}”</Label>
      <Row>
        <Stack sx={{ flex: 1, minWidth: '10rem' }}>
          <Input id={id} value={draft} aria-invalid={problem !== null || undefined} aria-describedby={problem ? `${id}-problem` : undefined} onChange={(event) => setDraft(event.target.value)} />
        </Stack>
        <Button
          variant="outline"
          size="sm"
          aria-disabled={draft === name || problem !== null || undefined}
          onClick={() => {
            if (draft !== name && problem === null) onChange(renameDefinition(definition, name, draft), definitionPointer(draft))
          }}
        >
          Rename {name}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onSelect(definitionPointer(name))}>
          Show {name}
        </Button>
        <Button variant="destructive" size="sm" onClick={() => onChange(deleteDefinition(definition, name))}>
          Delete {name}
        </Button>
      </Row>
      {problem ? <ErrorText id={`${id}-problem`}>{problem}</ErrorText> : null}
    </Stack>
  )
}

/**
 * Named definitions (spec 013, US1 scenario 5): add one, rename it (every use is renamed too) or delete it (its uses
 * stay and the server reports them). Each definition's node is edited from its row in the tree.
 */
export function DefinitionsPanel({
  definition,
  onChange,
  onSelect,
}: {
  readonly definition: Definition
  readonly onChange: (definition: Definition, selected?: string) => void
  readonly onSelect: (pointer: string) => void
}) {
  const id = useId()
  const names = Object.keys(definition.definitions)
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Named definitions</CardTitle>
      <Muted>A named definition is a type used in several places (for example an audio URL); fields use it with the type “Named definition”.</Muted>
      {names.length ? (
        <Stack component="ul" sx={{ listStyle: 'none', m: 0, p: 0, gap: 1.5 }}>
          {names.map((name) => (
            <DefinitionRow key={name} name={name} definition={definition} onChange={onChange} onSelect={onSelect} />
          ))}
        </Stack>
      ) : (
        <Muted>None yet.</Muted>
      )}
      <Row>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const added = addDefinition(definition)
            onChange(added.definition, definitionPointer(added.name))
          }}
        >
          Add definition
        </Button>
      </Row>
    </Card>
  )
}
