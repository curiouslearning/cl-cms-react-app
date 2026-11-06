import { hasSecondLine } from './rowText'

describe('hasSecondLine (spec 016, FR-010)', () => {
  it('is true when there is a gloss or a pronunciation', () => {
    expect(hasSecondLine({ gloss: 'book', pronunciation: 'k i t a b u' })).toBe(true)
    expect(hasSecondLine({ gloss: 'book', pronunciation: null })).toBe(true)
    expect(hasSecondLine({ gloss: null, pronunciation: 'k' })).toBe(true)
    expect(hasSecondLine({ gloss: null, pronunciation: null })).toBe(false)
    expect(hasSecondLine({ gloss: '', pronunciation: '' })).toBe(false)
  })
})
