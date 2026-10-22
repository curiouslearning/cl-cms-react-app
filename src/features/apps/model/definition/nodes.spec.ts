import type { DefinitionNode } from '@/shared/api'
import { CHOOSABLE_TYPES, changeType, newNode } from './nodes'

const defs = { definitions: { audio: { type: 'string' } as DefinitionNode } }

describe('node factories and type changes (spec 013, US1 scenario 2)', () => {
  it('offers every type except raw, each with valid defaults', () => {
    expect(CHOOSABLE_TYPES).not.toContain('raw')
    expect(CHOOSABLE_TYPES.map((t) => newNode(t, defs))).toEqual([
      { type: 'string' },
      { type: 'integer' },
      { type: 'number' },
      { type: 'boolean' },
      { type: 'enum', values: ['option 1'] },
      { type: 'object', fields: [] },
      { type: 'map', values: { type: 'string' } },
      { type: 'array', items: { type: 'string' } },
      { type: 'union', options: [{ type: 'string' }, { type: 'number' }] },
      { type: 'reference', to: ['grapheme'] },
      { type: 'ref', definition: 'audio' },
    ])
    expect(newNode('ref', { definitions: {} })).toEqual({ type: 'ref', definition: '' })
  })

  it('keeps the title and description on a type change and drops the old type’s settings', () => {
    const node: DefinitionNode = { type: 'string', title: 'T', description: 'D', minLength: 2, pickFrom: ['word'] }
    expect(changeType(node, 'integer', defs)).toEqual({ type: 'integer', title: 'T', description: 'D' })
    expect(changeType(node, 'string', defs)).toBe(node)
  })

  it('replaces a raw fragment with a modelled node', () => {
    expect(changeType({ type: 'raw', schema: { type: 'string', format: 'email' } }, 'string', defs)).toEqual({ type: 'string' })
  })
})
