import type { Definition, DefinitionNode, Field } from '@/shared/api'
import { definitionPointer, fieldPointer, isWithin, ROOT } from './pointers'
import { keyOf, type FieldPlace } from './tree'

/**
 * The builder's rows (research R5): the root, each field, list items and map values, then each named definition, in
 * pre-order. A `ref` is a leaf here (its definition is edited in its own section). Each row is addressed by the JSON
 * Pointer of its node, the form of a problem's `at`.
 */

export type RowKind = 'root' | 'field' | 'items' | 'values' | 'definition'

export interface Row {
  /** Stable across edits and moves (a React key). */
  readonly id: string
  readonly kind: RowKind
  readonly pointer: string
  /** Nesting level for display; the root and each definition are 0. */
  readonly level: number
  /** The field key, "Items", "Other keys", the definition name or "Document". */
  readonly label: string
  readonly node: DefinitionNode
  /** For field rows: the field and where it is. */
  readonly field?: { readonly value: Field; readonly place: FieldPlace }
  /** The definition this row belongs to; `null` in the root tree. */
  readonly definitionName: string | null
}

function childRows(node: DefinitionNode, pointer: string, id: string, level: number, definitionName: string | null, out: Row[]): void {
  if (node.type === 'object' || node.type === 'map') {
    ;(node.fields ?? []).forEach((field, index) => {
      const at = fieldPointer(pointer, index)
      const key = keyOf(field)
      out.push({ id: key, kind: 'field', pointer: at, level, label: field.key, node: field.node, field: { value: field, place: { container: pointer, index } }, definitionName })
      childRows(field.node, at, key, level + 1, definitionName, out)
    })
  }
  if (node.type === 'map') {
    const at = `${pointer}/values`
    out.push({ id: `${id}/values`, kind: 'values', pointer: at, level, label: 'Other keys', node: node.values, definitionName })
    childRows(node.values, at, `${id}/values`, level + 1, definitionName, out)
  }
  if (node.type === 'array') {
    const at = `${pointer}/items`
    out.push({ id: `${id}/items`, kind: 'items', pointer: at, level, label: 'Items', node: node.items, definitionName })
    childRows(node.items, at, `${id}/items`, level + 1, definitionName, out)
  }
}

/** How a row is named in buttons: the field key in quotes, or the row's own name. */
export function rowName(row: Row, rows: readonly Row[]): string {
  switch (row.kind) {
    case 'field':
      return `"${row.label}"`
    case 'root':
      return 'Document'
    case 'definition':
      return `definition "${row.label}"`
    case 'items':
    case 'values': {
      const parent = rows.find((r) => r.pointer === row.pointer.replace(/\/(items|values)$/, ''))
      return `${row.label} of ${parent ? rowName(parent, rows) : 'the list'}`
    }
    default: {
      const unknown: never = row.kind
      return unknown
    }
  }
}

/** Every row of the definition, root tree first, then the named definitions in their order. */
export function rowsOf(definition: Definition): Row[] {
  const rows: Row[] = [{ id: 'root', kind: 'root', pointer: ROOT, level: 0, label: 'Document', node: definition.root, definitionName: null }]
  childRows(definition.root, ROOT, 'root', 1, null, rows)
  for (const [name, node] of Object.entries(definition.definitions)) {
    const pointer = definitionPointer(name)
    rows.push({ id: `def:${name}`, kind: 'definition', pointer, level: 0, label: name, node, definitionName: name })
    childRows(node, pointer, `def:${name}`, 1, name, rows)
  }
  return rows
}

/** Things the server places with a definition pointer (`Problem.at`, `SchemaChange.at`). */
export interface Placeable {
  readonly at?: string
}

export interface Placement<T> {
  /** By row pointer. */
  readonly byRow: ReadonlyMap<string, readonly T[]>
  /** Those whose `at` names no row (or that have none): listed in the summary only (A3). */
  readonly unplaced: readonly T[]
}

/** The row with the longest pointer that contains `at` (so a union option's problem lands on the union; R5). */
export function rowFor(rows: readonly Row[], at: string): Row | undefined {
  // A field itself (`…/fields/3`, its `key` or `required`) is shown on its node's row.
  const target = at.replace(/^(.*\/fields\/\d+)(\/(key|required))?$/, '$1/node')
  let best: Row | undefined
  for (const row of rows) if (isWithin(target, row.pointer) && (best === undefined || row.pointer.length > best.pointer.length)) best = row
  return best
}

/** Places problems or changes at their rows, keeping their order. */
export function place<T extends Placeable>(rows: readonly Row[], items: readonly T[]): Placement<T> {
  const byRow = new Map<string, T[]>()
  const unplaced: T[] = []
  for (const item of items) {
    const row = item.at === undefined ? undefined : rowFor(rows, item.at)
    if (row === undefined) unplaced.push(item)
    else byRow.set(row.pointer, [...(byRow.get(row.pointer) ?? []), item])
  }
  return { byRow, unplaced }
}
