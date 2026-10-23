import type { Definition, DefinitionNode, Field } from '@/shared/api'
import { hasFields, newNode, type ChoosableType } from './nodes'
import { fieldLocation, segmentsOf } from './pointers'

/**
 * Immutable edits of a definition tree (spec 013, US1; research R5, R6). Every edit returns a new definition that
 * shares every untouched node, so the builder can tell by reference whether a check is about the current tree (R4).
 * Field objects keep a stable key across edits and moves ({@link keyOf}), which the tree uses as React keys so focus
 * stays on a moved row.
 */

const keys = new WeakMap<Field, string>()
let nextKey = 1

/** A key that stays the same for a field through moves and edits (research R6). */
export function keyOf(field: Field): string {
  let key = keys.get(field)
  if (key === undefined) {
    key = `f${String(nextKey++)}`
    keys.set(field, key)
  }
  return key
}

/** `field` with some of its parts changed, keeping its key. */
function withField(field: Field, patch: Partial<Field>): Field {
  const next: Field = { ...field, ...patch }
  keys.set(next, keyOf(field))
  return next
}

const fieldsOf = (node: DefinitionNode): readonly Field[] => (hasFields(node) ? (node.fields ?? []) : [])

function withFields(node: DefinitionNode, fields: readonly Field[]): DefinitionNode {
  if (node.type === 'object') return { ...node, fields }
  if (node.type === 'map') {
    const { fields: _old, ...rest } = node
    return fields.length ? { ...rest, fields } : rest
  }
  throw new Error(`A ${node.type} node has no fields`)
}

function updateIn(node: DefinitionNode, segments: readonly string[], fn: (node: DefinitionNode) => DefinitionNode): DefinitionNode {
  const [head, ...rest] = segments
  if (head === undefined) return fn(node)
  if (head === 'fields') {
    const [index, nodeKey, ...deeper] = rest
    const i = Number(index)
    const fields = fieldsOf(node)
    const field = fields[i]
    if (field === undefined || nodeKey !== 'node') throw new Error(`No field ${String(index)} here`)
    return withFields(node, fields.map((f, j) => (j === i ? withField(f, { node: updateIn(f.node, deeper, fn) }) : f)))
  }
  if (head === 'items' && node.type === 'array') return { ...node, items: updateIn(node.items, rest, fn) }
  if (head === 'values' && node.type === 'map') return { ...node, values: updateIn(node.values, rest, fn) }
  throw new Error(`No "${head}" in a ${node.type} node`)
}

/** Applies `fn` to the node at `pointer`. */
export function updateNode(definition: Definition, pointer: string, fn: (node: DefinitionNode) => DefinitionNode): Definition {
  const [top, ...rest] = segmentsOf(pointer)
  if (top === 'root') {
    const root = updateIn(definition.root, rest, fn)
    if (root.type !== 'object' && root.type !== 'map') throw new Error('The root must stay an object or a map')
    return { ...definition, root }
  }
  const [name, ...deeper] = rest
  const target = name === undefined ? undefined : definition.definitions[name]
  if (top !== 'definitions' || name === undefined || target === undefined) throw new Error(`No node at ${pointer}`)
  return { ...definition, definitions: { ...definition.definitions, [name]: updateIn(target, deeper, fn) } }
}

export const replaceNode = (definition: Definition, pointer: string, node: DefinitionNode) => updateNode(definition, pointer, () => node)

/** The node at `pointer`, or `undefined`. */
export function nodeAt(definition: Definition, pointer: string): DefinitionNode | undefined {
  const [top, ...rest] = segmentsOf(pointer)
  let node: DefinitionNode | undefined
  let segments = rest
  if (top === 'root') node = definition.root
  else if (top === 'definitions') {
    const [name, ...deeper] = rest
    node = name === undefined ? undefined : definition.definitions[name]
    segments = deeper
  }
  while (node !== undefined && segments.length) {
    const [head, ...tail] = segments
    if (head === 'fields') {
      const [index, , ...deeper] = tail
      node = fieldsOf(node)[Number(index)]?.node
      segments = deeper
    } else if (head === 'items' && node.type === 'array') {
      node = node.items
      segments = tail
    } else if (head === 'values' && node.type === 'map') {
      node = node.values
      segments = tail
    } else return undefined
  }
  return node
}

export function fieldsAt(definition: Definition, container: string): readonly Field[] {
  const node = nodeAt(definition, container)
  return node === undefined ? [] : fieldsOf(node)
}

/** A location in the tree: field `index` of the field list owned by the node at `container`. */
export interface FieldPlace {
  readonly container: string
  readonly index: number
}

/** A key not used in `fields`: `field 1`, `field 2`, … */
function freshKey(fields: readonly Field[]): string {
  for (let n = fields.length + 1; ; n += 1) {
    const key = `field ${String(n)}`
    if (!fields.some((f) => f.key === key)) return key
  }
}

/** Adds an optional field of `type` at the end of the list at `container`. */
export function addField(definition: Definition, container: string, type: ChoosableType = 'string'): { definition: Definition; place: FieldPlace } {
  const fields = fieldsAt(definition, container)
  const field: Field = { key: freshKey(fields), required: false, node: newNode(type, definition) }
  return { definition: updateNode(definition, container, (node) => withFields(node, [...fields, field])), place: { container, index: fields.length } }
}

export function deleteField(definition: Definition, place: FieldPlace): Definition {
  return updateNode(definition, place.container, (node) => withFields(node, fieldsOf(node).filter((_, i) => i !== place.index)))
}

/** Changes a field's key and/or required flag (the key exactly as typed). */
export function patchField(definition: Definition, place: FieldPlace, patch: Partial<Pick<Field, 'key' | 'required'>>): Definition {
  return updateNode(definition, place.container, (node) =>
    withFields(node, fieldsOf(node).map((f, i) => (i === place.index ? withField(f, patch) : f))),
  )
}

/** Moves a field by `delta` places among its siblings (the same `Field` object moves). */
export function moveField(definition: Definition, place: FieldPlace, delta: -1 | 1): { definition: Definition; place: FieldPlace } {
  const fields = fieldsAt(definition, place.container)
  const to = place.index + delta
  const field = fields[place.index]
  if (field === undefined || to < 0 || to >= fields.length) return { definition, place }
  const next = fields.filter((_, i) => i !== place.index)
  next.splice(to, 0, field)
  return { definition: updateNode(definition, place.container, (node) => withFields(node, next)), place: { container: place.container, index: to } }
}

/** The node that would receive the field at `place` on Indent: the field above, through list items, when it holds fields. */
export function indentTarget(definition: Definition, place: FieldPlace): string | null {
  if (place.index === 0) return null
  const above = fieldsAt(definition, place.container)[place.index - 1]
  if (above === undefined) return null
  let pointer = `${place.container}/fields/${String(place.index - 1)}/node`
  let node = above.node
  while (node.type === 'array') {
    pointer = `${pointer}/items`
    node = node.items
  }
  return hasFields(node) ? pointer : null
}

/** Indent: the field moves to the end of the field list of the field above (Clarifications). */
export function indentField(definition: Definition, place: FieldPlace): { definition: Definition; place: FieldPlace } {
  const target = indentTarget(definition, place)
  const field = fieldsAt(definition, place.container)[place.index]
  if (target === null || field === undefined) return { definition, place }
  const removed = deleteField(definition, place)
  const fields = fieldsAt(removed, target)
  return { definition: updateNode(removed, target, (node) => withFields(node, [...fields, field])), place: { container: target, index: fields.length } }
}

/** Where Outdent would put the field at `place`: just after its enclosing field, or `null` at the top of a tree. */
export function outdentTarget(place: FieldPlace): FieldPlace | null {
  const enclosing = fieldLocation(place.container.replace(/(\/(items|values))+$/, ''))
  return enclosing === null ? null : { container: enclosing.container, index: enclosing.index + 1 }
}

/** Outdent: the field moves out of its enclosing object or map, to just after it (Clarifications). */
export function outdentField(definition: Definition, place: FieldPlace): { definition: Definition; place: FieldPlace } {
  const target = outdentTarget(place)
  const field = fieldsAt(definition, place.container)[place.index]
  if (target === null || field === undefined) return { definition, place }
  const removed = deleteField(definition, place)
  const fields = [...fieldsAt(removed, target.container)]
  fields.splice(target.index, 0, field)
  return { definition: updateNode(removed, target.container, (node) => withFields(node, fields)), place: target }
}

// ── Named definitions (US1 scenario 5) ──────────────────────────────────────

export const DEFINITION_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/

/** Why `name` can't name a definition (contract §2.1), or `null`. */
export function definitionNameProblem(name: string, definition: Definition, except?: string): string | null {
  if (!DEFINITION_NAME.test(name)) return 'Start with a letter; use only letters, digits and _ (at most 64).'
  if (name.toLowerCase().startsWith('cms')) return 'Names starting with “cms” are reserved.'
  if (name !== except && Object.hasOwn(definition.definitions, name)) return 'Another definition has this name.'
  return null
}

/** Adds an empty object definition named `definitionN`; returns its name. */
export function addDefinition(definition: Definition): { definition: Definition; name: string } {
  let n = Object.keys(definition.definitions).length + 1
  while (Object.hasOwn(definition.definitions, `definition${String(n)}`)) n += 1
  const name = `definition${String(n)}`
  return { definition: { ...definition, definitions: { ...definition.definitions, [name]: { type: 'object', fields: [] } } }, name }
}

function renameRefs(node: DefinitionNode, from: string, to: string): DefinitionNode {
  switch (node.type) {
    case 'ref':
      return node.definition === from ? { ...node, definition: to } : node
    case 'object':
    case 'map': {
      const fields = fieldsOf(node)
      const renamed = fields.map((f) => {
        const next = renameRefs(f.node, from, to)
        return next === f.node ? f : withField(f, { node: next })
      })
      const withNamed = renamed.some((f, i) => f !== fields[i]) ? withFields(node, renamed) : node
      if (withNamed.type !== 'map') return withNamed
      const values = renameRefs(withNamed.values, from, to)
      return values === withNamed.values ? withNamed : { ...withNamed, values }
    }
    case 'array': {
      const items = renameRefs(node.items, from, to)
      return items === node.items ? node : { ...node, items }
    }
    default:
      return node
  }
}

/** Renames a definition in place (its order kept) and every `ref` to it (Clarifications). */
export function renameDefinition(definition: Definition, from: string, to: string): Definition {
  if (from === to || !Object.hasOwn(definition.definitions, from)) return definition
  const definitions: Record<string, DefinitionNode> = {}
  for (const [name, node] of Object.entries(definition.definitions)) definitions[name === from ? to : name] = renameRefs(node, from, to)
  const root = renameRefs(definition.root, from, to)
  return { ...definition, root: root.type === 'object' || root.type === 'map' ? root : definition.root, definitions }
}

/** Deletes a definition; its uses stay (the server reports `DEFINITION_UNKNOWN` there). */
export function deleteDefinition(definition: Definition, name: string): Definition {
  const { [name]: _removed, ...definitions } = definition.definitions
  return { ...definition, definitions }
}
