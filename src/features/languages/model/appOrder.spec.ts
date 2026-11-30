import { moveKey, sameOrder } from './appOrder'

describe('reordering apps (spec 024, US4)', () => {
  const keys = ['a', 'b', 'c', 'd']

  it('moves an app down one place (Move down)', () => {
    expect(moveKey(keys, 0, 1)).toEqual(['b', 'a', 'c', 'd'])
  })

  it('moves an app up one place (Move up)', () => {
    expect(moveKey(keys, 2, 1)).toEqual(['a', 'c', 'b', 'd'])
  })

  it('puts a dragged app where the row it was dropped on was', () => {
    expect(moveKey(keys, 0, 3)).toEqual(['b', 'c', 'd', 'a'])
    expect(moveKey(keys, 3, 0)).toEqual(['d', 'a', 'b', 'c'])
  })

  it('keeps the order past either end, and for an unknown position', () => {
    expect(moveKey(keys, 0, -1)).toEqual(keys)
    expect(moveKey(keys, 3, 4)).toEqual(keys)
    expect(moveKey(keys, 9, 0)).toEqual(keys)
  })

  it('never changes the list it was given', () => {
    const given = [...keys]
    moveKey(given, 0, 2)
    expect(given).toEqual(keys)
  })

  it('tells whether two orders are the same', () => {
    expect(sameOrder(keys, [...keys])).toBe(true)
    expect(sameOrder(keys, moveKey(keys, 0, 1))).toBe(false)
    expect(sameOrder(keys, keys.slice(1))).toBe(false)
  })
})
