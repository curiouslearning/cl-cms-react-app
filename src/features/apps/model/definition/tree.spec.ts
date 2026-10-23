import type { Definition, DefinitionNode, Field } from '@/shared/api'
import {
  addDefinition,
  addField,
  definitionNameProblem,
  deleteDefinition,
  deleteField,
  indentField,
  indentTarget,
  keyOf,
  moveField,
  nodeAt,
  outdentField,
  outdentTarget,
  patchField,
  renameDefinition,
  replaceNode,
} from './tree'

const f = (key: string, node: DefinitionNode = { type: 'string' }, required = false): Field => ({ key, required, node })
const def = (fields: Field[], definitions: Definition['definitions'] = {}): Definition => ({
  format: 'cms-definition/1',
  schemaVersion: '1.0.0',
  root: { type: 'object', fields },
  definitions,
})
const keysAt = (d: Definition, pointer: string) => {
  const node = nodeAt(d, pointer)
  return node && (node.type === 'object' || node.type === 'map') ? (node.fields ?? []).map((x) => x.key) : null
}

describe('definition tree edits (spec 013, US1; research R5, R6)', () => {
  it('reads and replaces nodes by pointer, sharing every untouched node', () => {
    const d = def([f('a'), f('list', { type: 'array', items: { type: 'object', fields: [f('x')] } })], { stone: { type: 'string' } })
    expect(nodeAt(d, '/root/fields/1/node/items/fields/0/node')).toEqual({ type: 'string' })
    expect(nodeAt(d, '/definitions/stone')).toEqual({ type: 'string' })
    expect(nodeAt(d, '/root/fields/9/node')).toBeUndefined()
    const next = replaceNode(d, '/root/fields/1/node/items/fields/0/node', { type: 'integer' })
    expect(nodeAt(next, '/root/fields/1/node/items/fields/0/node')).toEqual({ type: 'integer' })
    expect(next.root.fields?.[0]).toBe(d.root.fields?.[0])
    expect(next.definitions).toEqual(d.definitions)
    expect(d.root.fields?.[1]?.node).toEqual({ type: 'array', items: { type: 'object', fields: [f('x')] } })
  })

  it('adds a field with a fresh key, patches its key exactly as typed and its required flag, and deletes it', () => {
    const { definition, place } = addField(def([f('field 1')]), '/root', 'integer')
    expect(place).toEqual({ container: '/root', index: 1 })
    expect(definition.root.fields?.[1]).toEqual({ key: 'field 2', required: false, node: { type: 'integer' } })
    const patched = patchField(definition, place, { key: '  Select your player ', required: true })
    expect(patched.root.fields?.[1]).toMatchObject({ key: '  Select your player ', required: true })
    expect(keysAt(deleteField(patched, { container: '/root', index: 0 }), '/root')).toEqual(['  Select your player '])
  })

  it('moves the same field object up and down, keeping its key; moves past the ends do nothing', () => {
    const d = def([f('a'), f('b'), f('c')])
    const b = d.root.fields?.[1]
    if (!b) throw new Error('seed')
    const key = keyOf(b)
    const up = moveField(d, { container: '/root', index: 1 }, -1)
    expect(keysAt(up.definition, '/root')).toEqual(['b', 'a', 'c'])
    expect(up.place).toEqual({ container: '/root', index: 0 })
    expect(up.definition.root.fields?.[0]).toBe(b)
    expect(moveField(up.definition, up.place, -1).definition).toBe(up.definition)
    const patched = patchField(d, { container: '/root', index: 1 }, { key: 'B' })
    const renamed = patched.root.fields?.[1]
    expect(renamed && keyOf(renamed)).toBe(key)
  })

  it('indents into the field above when it is an object, a map or a list of them, at the end', () => {
    const d = def([f('obj', { type: 'object', fields: [f('x')] }), f('a'), f('list', { type: 'array', items: { type: 'map', values: { type: 'string' } } }), f('b'), f('text'), f('c')])
    expect(indentTarget(d, { container: '/root', index: 0 })).toBeNull()
    expect(indentTarget(d, { container: '/root', index: 1 })).toBe('/root/fields/0/node')
    expect(indentTarget(d, { container: '/root', index: 3 })).toBe('/root/fields/2/node/items')
    expect(indentTarget(d, { container: '/root', index: 5 })).toBeNull()
    const once = indentField(d, { container: '/root', index: 1 })
    expect(once.place).toEqual({ container: '/root/fields/0/node', index: 1 })
    expect(keysAt(once.definition, '/root/fields/0/node')).toEqual(['x', 'a'])
    const twice = indentField(once.definition, { container: '/root', index: 2 })
    expect(twice.place).toEqual({ container: '/root/fields/1/node/items', index: 0 })
    expect(keysAt(twice.definition, '/root/fields/1/node/items')).toEqual(['b'])
    expect(keysAt(twice.definition, '/root')).toEqual(['obj', 'list', 'text', 'c'])
  })

  it('outdents a field to just after its enclosing field; top-level fields cannot', () => {
    const d = def([f('obj', { type: 'object', fields: [f('x'), f('y')] }), f('list', { type: 'array', items: { type: 'object', fields: [f('z')] } }), f('end')])
    expect(outdentTarget({ container: '/root', index: 0 })).toBeNull()
    expect(outdentTarget({ container: '/definitions/stone', index: 0 })).toBeNull()
    const out = outdentField(d, { container: '/root/fields/0/node', index: 0 })
    expect(out.place).toEqual({ container: '/root', index: 1 })
    expect(keysAt(out.definition, '/root')).toEqual(['obj', 'x', 'list', 'end'])
    expect(keysAt(out.definition, '/root/fields/0/node')).toEqual(['y'])
    const fromItems = outdentField(d, { container: '/root/fields/1/node/items', index: 0 })
    expect(keysAt(fromItems.definition, '/root')).toEqual(['obj', 'list', 'z', 'end'])
  })

  it('adds, renames (with every ref) and deletes named definitions, keeping their order', () => {
    const d = def([f('a', { type: 'ref', definition: 'audio' }), f('list', { type: 'array', items: { type: 'ref', definition: 'audio' } })], {
      audio: { type: 'string' },
      stone: { type: 'object', fields: [f('s', { type: 'ref', definition: 'audio' })] },
    })
    const added = addDefinition(d)
    expect(added.name).toBe('definition3')
    expect(Object.keys(added.definition.definitions)).toEqual(['audio', 'stone', 'definition3'])
    const renamed = renameDefinition(added.definition, 'audio', 'recording')
    expect(Object.keys(renamed.definitions)).toEqual(['recording', 'stone', 'definition3'])
    expect(nodeAt(renamed, '/root/fields/0/node')).toEqual({ type: 'ref', definition: 'recording' })
    expect(nodeAt(renamed, '/root/fields/1/node/items')).toEqual({ type: 'ref', definition: 'recording' })
    expect(nodeAt(renamed, '/definitions/stone/fields/0/node')).toEqual({ type: 'ref', definition: 'recording' })
    const deleted = deleteDefinition(renamed, 'recording')
    expect(Object.keys(deleted.definitions)).toEqual(['stone', 'definition3'])
    expect(nodeAt(deleted, '/root/fields/0/node')).toEqual({ type: 'ref', definition: 'recording' })
  })

  it('explains invalid definition names', () => {
    const d = def([], { stone: { type: 'string' } })
    expect(definitionNameProblem('stone', d)).toBe('Another definition has this name.')
    expect(definitionNameProblem('stone', d, 'stone')).toBeNull()
    expect(definitionNameProblem('1st', d)).toMatch(/Start with a letter/)
    expect(definitionNameProblem('cmsWord', d)).toMatch(/reserved/)
    expect(definitionNameProblem('audio_url', d)).toBeNull()
  })
})
