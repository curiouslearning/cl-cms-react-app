import type { Definition, DefinitionNode, Field, Problem } from '@/shared/api'
import { place, rowFor, rowsOf } from './rows'
import { moveField } from './tree'

const f = (key: string, node: DefinitionNode = { type: 'string' }): Field => ({ key, required: false, node })
const definition: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '1.0.0',
  root: {
    type: 'object',
    fields: [
      f('a/b~c'),
      f('Levels', { type: 'array', items: { type: 'ref', definition: 'level' } }),
      f('OtherAudios', { type: 'map', fields: [f('Select your player')], values: { type: 'string' } }),
      f('version', { type: 'union', options: [{ type: 'string' }, { type: 'number' }] }),
    ],
  },
  definitions: { level: { type: 'object', fields: [f('n', { type: 'integer' })] } },
}
const problem = (at: string | undefined): Problem => ({ code: 'X', severity: 'warning', message: at ?? 'none', ...(at === undefined ? {} : { at }) })

describe('builder rows and problem placement (spec 013, research R5)', () => {
  it('lists the root tree in pre-order, then each named definition, with escaped pointers and levels', () => {
    expect(rowsOf(definition).map((r) => [r.kind, r.label, r.pointer, r.level])).toEqual([
      ['root', 'Document', '/root', 0],
      ['field', 'a/b~c', '/root/fields/0/node', 1],
      ['field', 'Levels', '/root/fields/1/node', 1],
      ['items', 'Items', '/root/fields/1/node/items', 2],
      ['field', 'OtherAudios', '/root/fields/2/node', 1],
      ['field', 'Select your player', '/root/fields/2/node/fields/0/node', 2],
      ['values', 'Other keys', '/root/fields/2/node/values', 2],
      ['field', 'version', '/root/fields/3/node', 1],
      ['definition', 'level', '/definitions/level', 0],
      ['field', 'n', '/definitions/level/fields/0/node', 1],
    ])
  })

  it('keeps row ids across moves', () => {
    const before = rowsOf(definition).find((r) => r.label === 'version')?.id
    const moved = moveField(definition, { container: '/root', index: 3 }, -1).definition
    expect(rowsOf(moved).find((r) => r.label === 'version')).toMatchObject({ id: before, pointer: '/root/fields/2/node' })
  })

  it('places each problem at the row with the longest containing pointer; others stay unplaced', () => {
    const rows = rowsOf(definition)
    expect(rowFor(rows, '/root/fields/3/node/options/1')?.label).toBe('version')
    expect(rowFor(rows, '/root/fields/0')?.label).toBe('a/b~c')
    expect(rowFor(rows, '/root/fields/2/key')?.label).toBe('OtherAudios')
    expect(rowFor(rows, '/root/fields/1/node/items')?.label).toBe('Items')
    expect(rowFor(rows, '/definitions/level')?.label).toBe('level')
    expect(rowFor(rows, '/root/fields/10/node')?.label).toBe('Document')
    const placed = place(rows, [problem('/definitions/level/fields/0/node'), problem('/definitions/gone'), problem(undefined), problem('/definitions/level/fields/0/node')])
    expect(placed.byRow.get('/definitions/level/fields/0/node')).toHaveLength(2)
    expect(placed.unplaced.map((p) => p.message)).toEqual(['/definitions/gone', 'none'])
  })
})
