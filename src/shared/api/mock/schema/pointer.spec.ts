import { canonical, sameJson } from './canonical'
import { child, escapeKey, segments } from './pointer'

describe('JSON Pointer helpers', () => {
  it('escapes ~ and / in keys and keeps spaces and casing', () => {
    expect(escapeKey('a/b~c')).toBe('a~1b~0c')
    expect(child('/root', 'Select your player')).toBe('/root/Select your player')
    expect(child('/Levels', '[]')).toBe('/Levels/[]')
    expect(child('/fields', 3)).toBe('/fields/3')
    expect(segments('/a~1b~0c/0')).toEqual(['a/b~c', '0'])
    expect(segments('')).toEqual([])
  })
})

describe('canonical JSON', () => {
  it('sorts object keys recursively and keeps array order', () => {
    expect(canonical({ b: 1, a: { d: [2, 1], c: null } })).toBe('{"a":{"c":null,"d":[2,1]},"b":1}')
    expect(sameJson({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true)
    expect(sameJson([1, 2], [2, 1])).toBe(false)
  })
})
