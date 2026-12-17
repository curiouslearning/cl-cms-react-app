import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'

import {
  PICK_FROM,
  REFERENCE_KINDS,
  type Definition,
  type DefinitionNode,
  type PickFrom,
  type ReferenceKind,
  type ScalarValue,
  type UnionOption,
} from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { Field, FieldGrid, Muted } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'

import { changeType, CHOOSABLE_TYPES, replaceNode, TYPE_LABELS, type ChoosableType, type Row } from '../model/definition'
import { Checks, NumberField, ScalarInput, TextField } from './inputs'

const PICK_LABELS: Readonly<Record<PickFrom, string>> = { grapheme: 'Graphemes', word: 'Words', audio: 'Recordings' }
const KIND_LABELS: Readonly<Record<ReferenceKind, string>> = { grapheme: 'Grapheme', word: 'Word', sound: 'Sound', syllable: 'Syllable', sentence: 'Sentence' }
const OPTION_TYPES = ['string', 'integer', 'number', 'boolean'] as const
type OptionType = (typeof OPTION_TYPES)[number]
const OPTION_LABELS: Readonly<Record<OptionType, string>> = { string: 'Text', integer: 'Whole number', number: 'Number', boolean: 'Yes / no' }

const isChoosable = (type: string): type is ChoosableType => CHOOSABLE_TYPES.some((t) => t === type)

/** `obj` with `key` set to `value`, or without it when `value` is undefined. */
function withOption<T extends object, K extends keyof T>(obj: T, key: K, value: T[K] | undefined): T {
  const copy = { ...obj }
  if (value === undefined) Reflect.deleteProperty(copy, key)
  else copy[key] = value
  return copy
}

const nonEmpty = <T,>(list: readonly T[]): T[] | undefined => (list.length ? [...list] : undefined)

function newOption(type: OptionType): UnionOption {
  return { type }
}

export interface NodeEditorProps {
  readonly definition: Definition
  readonly row: Row
  readonly onChange: (definition: Definition) => void
}

/**
 * The type of the selected node and exactly that type's options (spec 013, US1 scenario 2; U2, U3). Containers say
 * where their parts are edited (their rows in the tree). The root can only be an object or a map.
 */
export function NodeEditor({ definition, row, onChange }: NodeEditorProps) {
  const id = useId()
  const node = row.node
  const set = (next: DefinitionNode) => onChange(replaceNode(definition, row.pointer, next))
  const types = row.kind === 'root' ? CHOOSABLE_TYPES.filter((t) => t === 'object' || t === 'map') : CHOOSABLE_TYPES
  const names = Object.keys(definition.definitions)

  return (
    <Stack sx={{ gap: 1.5 }}>
      <Field>
        <Label htmlFor={`${id}-type`}>Type</Label>
        <NativeSelect
          id={`${id}-type`}
          value={node.type}
          onChange={(event) => {
            const type = event.target.value
            if (isChoosable(type)) set(changeType(node, type, definition))
          }}
        >
          {node.type === 'raw' ? (
            <option value="raw" disabled>
              {TYPE_LABELS.raw}
            </option>
          ) : null}
          {types.map((type) => (
            <option key={type} value={type}>
              {TYPE_LABELS[type]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Options node={node} names={names} set={set} />
    </Stack>
  )
}

function Options({ node, names, set }: { readonly node: DefinitionNode; readonly names: readonly string[]; readonly set: (node: DefinitionNode) => void }) {
  switch (node.type) {
    case 'string':
      return (
        <>
          <FieldGrid>
            <NumberField label="Minimum length" integer value={node.minLength} onChange={(v) => set(withOption(node, 'minLength', v))} />
            <NumberField label="Maximum length" integer value={node.maxLength} onChange={(v) => set(withOption(node, 'maxLength', v))} />
          </FieldGrid>
          <TextField label="Pattern" hint="A regular expression the text must match." value={node.pattern} onChange={(v) => set(withOption(node, 'pattern', v))} />
          <TextField label="Default" value={node.default} onChange={(v) => set(withOption(node, 'default', v))} />
          <Checks legend="Picker hint (suggestions; any text is still allowed)" options={PICK_FROM} labels={PICK_LABELS} value={node.pickFrom ?? []} onChange={(v) => set(withOption(node, 'pickFrom', nonEmpty(v)))} />
        </>
      )
    case 'integer':
    case 'number': {
      const integer = node.type === 'integer'
      return (
        <FieldGrid columns={3}>
          <NumberField label="Minimum" integer={integer} value={node.minimum} onChange={(v) => set(withOption(node, 'minimum', v))} />
          <NumberField label="Maximum" integer={integer} value={node.maximum} onChange={(v) => set(withOption(node, 'maximum', v))} />
          <NumberField label="Default" integer={integer} value={node.default} onChange={(v) => set(withOption(node, 'default', v))} />
        </FieldGrid>
      )
    }
    case 'boolean':
      return <BooleanDefault value={node.default} onChange={(v) => set(withOption(node, 'default', v))} />
    case 'enum':
      return <EnumValues values={node.values} defaultValue={node.default} onChange={(values, def) => set(withOption({ ...node, values }, 'default', def))} />
    case 'object':
      return <Muted>Its fields are the rows under it in the tree: use “Add field” there.</Muted>
    case 'map':
      return <Muted>Any key is allowed. Keys listed as fields under it use their own type; every other key uses the type of its “Other keys” row.</Muted>
    case 'array':
      return (
        <>
          <FieldGrid>
            <NumberField label="Minimum items" integer value={node.minItems} onChange={(v) => set(withOption(node, 'minItems', v))} />
            <NumberField label="Maximum items" integer value={node.maxItems} onChange={(v) => set(withOption(node, 'maxItems', v))} />
          </FieldGrid>
          <Muted>The type of each item is its “Items” row in the tree.</Muted>
        </>
      )
    case 'union':
      return <UnionOptions node={node} set={set} />
    case 'reference':
      return (
        <>
          <Checks legend="Can point at" options={REFERENCE_KINDS} labels={KIND_LABELS} value={node.to} atLeastOne onChange={(to) => set({ ...node, to })} />
          <Muted>Editors pick one item of the content’s language; the game receives the whole item.</Muted>
        </>
      )
    case 'ref':
      return <RefOptions node={node} names={names} set={set} />
    case 'raw':
      return null
    default: {
      const unknown: never = node
      return unknown
    }
  }
}

function BooleanDefault({ value, onChange }: { readonly value: boolean | undefined; readonly onChange: (value: boolean | undefined) => void }) {
  const id = useId()
  return (
    <Field>
      <Label htmlFor={id}>Default</Label>
      <NativeSelect id={id} value={value === undefined ? '' : String(value)} onChange={(event) => onChange(event.target.value === '' ? undefined : event.target.value === 'true')}>
        <option value="">None</option>
        <option value="true">Yes (true)</option>
        <option value="false">No (false)</option>
      </NativeSelect>
    </Field>
  )
}

function EnumValues({
  values,
  defaultValue,
  onChange,
}: {
  readonly values: readonly ScalarValue[]
  readonly defaultValue: ScalarValue | undefined
  readonly onChange: (values: ScalarValue[], defaultValue: ScalarValue | undefined) => void
}) {
  const id = useId()
  const defaultIndex = defaultValue === undefined ? -1 : values.findIndex((v) => v === defaultValue)
  return (
    <Stack sx={{ gap: 1 }}>
      <Typography variant="caption" sx={{ fontWeight: 500, color: 'text.secondary' }}>
        Choices
      </Typography>
      {values.map((value, i) => (
        <Stack key={i} direction="row" sx={{ gap: 1, alignItems: 'flex-end' }}>
          <Stack sx={{ flex: 1, minWidth: 0 }}>
            <ScalarInput
              label={`Choice ${String(i + 1)}`}
              value={value}
              onChange={(next) => onChange(values.map((v, j) => (j === i ? next : v)), i === defaultIndex ? next : defaultValue)}
            />
          </Stack>
          <Button
            variant="outline"
            size="sm"
            aria-disabled={values.length === 1 || undefined}
            onClick={() => {
              if (values.length > 1) onChange(values.filter((_, j) => j !== i), i === defaultIndex ? undefined : defaultValue)
            }}
          >
            Remove choice {i + 1}
          </Button>
        </Stack>
      ))}
      <Button variant="outline" size="sm" onClick={() => onChange([...values, `option ${String(values.length + 1)}`], defaultValue)}>
        Add choice
      </Button>
      <Field>
        <Label htmlFor={`${id}-default`}>Default</Label>
        <NativeSelect
          id={`${id}-default`}
          value={String(defaultIndex)}
          onChange={(event) => {
            const index = Number(event.target.value)
            onChange([...values], index < 0 ? undefined : values[index])
          }}
        >
          <option value="-1">None</option>
          {values.map((value, i) => (
            <option key={i} value={String(i)}>
              {JSON.stringify(value)}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </Stack>
  )
}

function UnionOptions({ node, set }: { readonly node: Extract<DefinitionNode, { type: 'union' }>; readonly set: (node: DefinitionNode) => void }) {
  const types = node.options.map((o) => o.type)
  const setOption = (index: number, option: UnionOption) => set({ ...node, options: node.options.map((o, i) => (i === index ? option : o)) })
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Checks
        legend="Accepts (2 to 4 types)"
        options={OPTION_TYPES}
        labels={OPTION_LABELS}
        value={types}
        onChange={(chosen) => {
          if (chosen.length < 2) return
          set({ ...node, options: chosen.map((t) => node.options.find((o) => o.type === t) ?? newOption(t)) })
        }}
      />
      {node.options.map((option, i) => {
        const label = OPTION_LABELS[option.type]
        switch (option.type) {
          case 'string':
            return (
              <FieldGrid key={option.type} columns={3}>
                <NumberField label={`${label}: minimum length`} integer value={option.minLength} onChange={(v) => setOption(i, withOption(option, 'minLength', v))} />
                <NumberField label={`${label}: maximum length`} integer value={option.maxLength} onChange={(v) => setOption(i, withOption(option, 'maxLength', v))} />
                <TextField label={`${label}: pattern`} value={option.pattern} onChange={(v) => setOption(i, withOption(option, 'pattern', v))} />
              </FieldGrid>
            )
          case 'integer':
          case 'number':
            return (
              <FieldGrid key={option.type}>
                <NumberField label={`${label}: minimum`} integer={option.type === 'integer'} value={option.minimum} onChange={(v) => setOption(i, withOption(option, 'minimum', v))} />
                <NumberField label={`${label}: maximum`} integer={option.type === 'integer'} value={option.maximum} onChange={(v) => setOption(i, withOption(option, 'maximum', v))} />
              </FieldGrid>
            )
          case 'boolean':
            return null
          default: {
            const unknown: never = option
            return unknown
          }
        }
      })}
      {node.default === undefined ? (
        <Button variant="outline" size="sm" onClick={() => set({ ...node, default: '' })}>
          Add a default
        </Button>
      ) : (
        <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-end' }}>
          <Stack sx={{ flex: 1, minWidth: 0 }}>
            <ScalarInput label="Default" value={node.default} onChange={(v) => set({ ...node, default: v })} />
          </Stack>
          <Button variant="outline" size="sm" onClick={() => set(withOption(node, 'default', undefined))}>
            Remove default
          </Button>
        </Stack>
      )}
    </Stack>
  )
}

function RefOptions({ node, names, set }: { readonly node: Extract<DefinitionNode, { type: 'ref' }>; readonly names: readonly string[]; readonly set: (node: DefinitionNode) => void }) {
  const id = useId()
  const known = names.includes(node.definition)
  return (
    <>
      <Field>
        <Label htmlFor={id}>Definition</Label>
        <NativeSelect id={id} value={node.definition} onChange={(event) => set({ ...node, definition: event.target.value })}>
          {known ? null : <option value={node.definition}>{node.definition ? `${node.definition} (missing)` : 'Choose a definition'}</option>}
          {names.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Checks legend="Picker hint (for a text definition)" options={PICK_FROM} labels={PICK_LABELS} value={node.pickFrom ?? []} onChange={(v) => set(withOption(node, 'pickFrom', nonEmpty(v)))} />
    </>
  )
}
