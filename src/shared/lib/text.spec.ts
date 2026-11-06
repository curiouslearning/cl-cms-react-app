import { charCount, clean, truncate } from './text'

describe('text rules (spec 016, T028)', () => {
  it('counts characters, not UTF-16 units', () => {
    expect(charCount('abc')).toBe(3)
    expect(charCount('😀😀')).toBe(2)
    expect('😀😀'.length).toBe(4)
  })

  it('truncates on characters and never splits a surrogate pair', () => {
    expect(truncate('abcdef', 3)).toBe('abc')
    expect(truncate('😀😀😀', 2)).toBe('😀😀')
    expect(truncate('ab', 5)).toBe('ab')
  })

  it('trims and normalises to NFC', () => {
    expect(clean('  é ')).toBe('é')
    expect(clean('é')).toBe('é')
  })
})
