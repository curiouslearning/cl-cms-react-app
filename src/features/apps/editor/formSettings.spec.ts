import { itemIdPrefix } from './formSettings'

describe('itemIdPrefix: a collection item form’s ids (spec 009, T017)', () => {
  it('follows the item’s path, so two open items never share an id', () => {
    expect(itemIdPrefix('Levels', 3)).toBe('root_Levels_3')
    expect(itemIdPrefix('Levels', 0)).not.toBe(itemIdPrefix('Levels', 1))
  })

  it('replaces characters that can’t be in an id', () => {
    expect(itemIdPrefix('Other audios: "x"', 0)).toBe('root_Other-audios---x-_0')
  })
})
