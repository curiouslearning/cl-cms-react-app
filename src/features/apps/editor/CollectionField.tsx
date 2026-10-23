import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Form from '@rjsf/mui'
import type { RJSFSchema, ValidatorType } from '@rjsf/utils'
import { memo, useCallback, useId, useState } from 'react'

import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ErrorText, Muted } from '@/shared/ui/layout'

import { countErrors, type CollectionIssues, type ErrorTree } from '../model/documentIssues'
import { schemaDefaults, toErrorSchema, type Collection } from './schemaTools'
import { FORM_FIELDS, FORM_TEMPLATES, FORM_UI, FORM_WIDGETS, itemIdPrefix } from './formSettings'
import { Collapsible, ItemButtons } from './templates'

const problems = (n: number) => `${String(n)} problem${n === 1 ? '' : 's'}`

interface ItemProps {
  /** The collection's key (`Levels`): with the index, the item form's id prefix. */
  readonly collectionKey: string
  readonly index: number
  readonly total: number
  readonly item: unknown
  readonly label: string
  readonly schema: RJSFSchema
  readonly validator: ValidatorType
  readonly errors: ErrorTree | undefined
  readonly open: boolean
  readonly readonly: boolean
  readonly onToggle: (index: number) => void
  readonly onItemChange: (index: number, value: unknown) => void
  readonly onMove: (from: number, to: number) => void
  readonly onRemove: (index: number) => void
}

/**
 * One item of a collection: a header (with its problem count), and while open its own rjsf form over the item only,
 * so typing re-processes this item, not the document (research R19). Memoised: other items don't re-render.
 */
const CollectionItem = memo(function CollectionItem({
  collectionKey,
  index,
  total,
  item,
  label,
  schema,
  validator,
  errors,
  open,
  readonly,
  onToggle,
  onItemChange,
  onMove,
  onRemove,
}: ItemProps) {
  const count = countErrors(errors)
  return (
    <Collapsible
      label={label}
      open={open}
      onToggle={() => onToggle(index)}
      status={count ? <Badge variant="destructive">{problems(count)}</Badge> : null}
      actions={
        readonly ? null : (
          <ItemButtons
            label={label}
            canMoveUp={index > 0}
            canMoveDown={index < total - 1}
            onMoveUp={() => onMove(index, index - 1)}
            onMoveDown={() => onMove(index, index + 1)}
            onRemove={() => onRemove(index)}
          />
        )
      }
    >
      {() => (
        <Form
          tagName="div"
          idPrefix={itemIdPrefix(collectionKey, index)}
          schema={schema}
          validator={validator}
          formData={item}
          uiSchema={FORM_UI}
          templates={FORM_TEMPLATES}
          widgets={FORM_WIDGETS}
          fields={FORM_FIELDS}
          readonly={readonly}
          showErrorList={false}
          noHtml5Validate
          {...(errors ? { extraErrors: toErrorSchema(errors) } : {})}
          onChange={(event) => onItemChange(index, event.formData)}
        />
      )}
    </Collapsible>
  )
})

export interface CollectionFieldProps {
  readonly collection: Collection
  readonly items: readonly unknown[]
  readonly validator: ValidatorType
  readonly issues: CollectionIssues | undefined
  readonly readonly: boolean
  /** Applies a change to the collection's items (functional, so rows can keep stable callbacks). */
  readonly onChange: (update: (items: readonly unknown[]) => readonly unknown[]) => void
}

let nextKey = 0
const newKey = () => `item-${String((nextKey += 1))}`

/**
 * A top-level array of objects (FTM's Levels) as a list of closed items, each opened item its own form (research
 * R19), with Add, Move up/down and Remove.
 */
export function CollectionField({ collection, items, validator, issues, readonly, onChange }: CollectionFieldProps) {
  const id = useId()
  // Stable keys, kept in step with add/move/remove, so React keeps each item's open state and form; renewed when the
  // document is replaced with one of another length.
  const [keys, setKeys] = useState<readonly string[]>(() => items.map(() => newKey()))
  if (keys.length !== items.length) setKeys(items.map(() => newKey()))
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())

  const onToggle = useCallback(
    (index: number) => {
      const key = keys[index]
      if (key === undefined) return
      setOpen((current) => {
        const next = new Set(current)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      })
    },
    [keys],
  )
  const onItemChange = useCallback(
    (index: number, value: unknown) => onChange((list) => list.map((item, i) => (i === index ? value : item))),
    [onChange],
  )
  const onMove = useCallback(
    (from: number, to: number) => {
      const move = <T,>(list: readonly T[]): T[] => {
        const next = [...list]
        const [moved] = next.splice(from, 1)
        if (moved !== undefined) next.splice(to, 0, moved)
        return next
      }
      setKeys(move)
      onChange(move)
    },
    [onChange],
  )
  const onRemove = useCallback(
    (index: number) => {
      setKeys((list) => list.filter((_, i) => i !== index))
      onChange((list) => list.filter((_, i) => i !== index))
    },
    [onChange],
  )
  const add = () => {
    const key = newKey()
    setKeys((list) => [...list, key])
    setOpen((current) => new Set(current).add(key))
    onChange((list) => [...list, schemaDefaults(validator, collection.itemSchema)])
  }

  return (
    <Box component="section" aria-labelledby={`${id}-title`} sx={{ mt: 2 }}>
      <Typography id={`${id}-title`} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {collection.title}
      </Typography>
      {collection.description ? <Muted>{collection.description}</Muted> : null}
      {issues?.own.map((message) => (
        <ErrorText key={message}>{message}</ErrorText>
      ))}
      <Box sx={{ mt: 1 }}>
        {items.map((item, index) => {
          const key = keys[index] ?? String(index)
          return (
            <CollectionItem
              key={key}
              collectionKey={collection.key}
              index={index}
              total={items.length}
              item={item}
              label={`${collection.itemTitle} ${String(index + 1)}`}
              schema={collection.itemSchema}
              validator={validator}
              errors={issues?.items.get(index)}
              open={open.has(key)}
              readonly={readonly}
              onToggle={onToggle}
              onItemChange={onItemChange}
              onMove={onMove}
              onRemove={onRemove}
            />
          )
        })}
        {items.length === 0 ? <Muted>No {collection.title.toLowerCase()} yet.</Muted> : null}
      </Box>
      {readonly ? null : (
        <Button type="button" variant="outline" size="sm" onClick={add}>
          Add {collection.itemTitle.toLowerCase()}
        </Button>
      )}
    </Box>
  )
}
