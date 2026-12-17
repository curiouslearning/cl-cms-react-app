import type { Definition, DefinitionNode, NodeType } from '@/shared/api'

/**
 * Node factories and type changes for the builder (spec 013, US1 scenario 2; Clarifications: a type change keeps the
 * title and description and drops the settings of the old type; a `raw` fragment is replaced by a modelled node).
 */

/** The types an admin can choose for a node (every type except `raw`, which only an import creates; contract §10). */
export const CHOOSABLE_TYPES = ['string', 'integer', 'number', 'boolean', 'enum', 'object', 'map', 'array', 'union', 'reference', 'ref'] as const
export type ChoosableType = (typeof CHOOSABLE_TYPES)[number]

/** How the builder names a node type. */
export const TYPE_LABELS: Readonly<Record<NodeType, string>> = {
  string: 'Text',
  integer: 'Whole number',
  number: 'Number',
  boolean: 'Yes / no',
  enum: 'Choice list',
  object: 'Object',
  map: 'Map (any keys)',
  array: 'List',
  union: 'One of several types',
  reference: 'Reference (grapheme, word, sound, syllable, sentence)',
  ref: 'Named definition',
  raw: 'As-is fragment (imported)',
}

/** A new node of `type` with valid defaults; a `ref` uses the first named definition (none: an empty name). */
export function newNode(type: ChoosableType, definition: Pick<Definition, 'definitions'>): DefinitionNode {
  switch (type) {
    case 'string':
    case 'integer':
    case 'number':
    case 'boolean':
      return { type }
    case 'enum':
      return { type: 'enum', values: ['option 1'] }
    case 'object':
      return { type: 'object', fields: [] }
    case 'map':
      return { type: 'map', values: { type: 'string' } }
    case 'array':
      return { type: 'array', items: { type: 'string' } }
    case 'union':
      return { type: 'union', options: [{ type: 'string' }, { type: 'number' }] }
    case 'reference':
      return { type: 'reference', to: ['grapheme'] }
    case 'ref':
      return { type: 'ref', definition: Object.keys(definition.definitions)[0] ?? '' }
    default: {
      const unknown: never = type
      return unknown
    }
  }
}

/** `node` as `type`: the title and description are kept (not for `raw`, which has none); other settings are dropped. */
export function changeType(node: DefinitionNode, type: ChoosableType, definition: Pick<Definition, 'definitions'>): DefinitionNode {
  if (node.type === type) return node
  const fresh = newNode(type, definition)
  if (node.type === 'raw') return fresh
  return {
    ...fresh,
    ...(node.title === undefined ? {} : { title: node.title }),
    ...(node.description === undefined ? {} : { description: node.description }),
  }
}

/** Whether fields can live in this node (an object, or a map's named fields). */
export const hasFields = (node: DefinitionNode): node is Extract<DefinitionNode, { type: 'object' | 'map' }> =>
  node.type === 'object' || node.type === 'map'

/** What a new schema starts from: an empty root object, version 1.0.0 (spec 013, US4 scenario 1; edge case). */
export function starterDefinition(): Definition {
  return { format: 'cms-definition/1', schemaVersion: '1.0.0', root: { type: 'object', fields: [] }, definitions: {} }
}
