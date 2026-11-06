import { secondLine } from './rowText'

describe('secondLine (spec 016, FR-010)', () => {
  it('joins the quoted gloss and the slashed pronunciation, whichever exist', () => {
    expect(secondLine({ gloss: 'book', pronunciation: 'k i t a b u' })).toBe('“book” · /k i t a b u/')
    expect(secondLine({ gloss: 'book', pronunciation: null })).toBe('“book”')
    expect(secondLine({ gloss: null, pronunciation: 'k' })).toBe('/k/')
    expect(secondLine({ gloss: null, pronunciation: null })).toBeNull()
    expect(secondLine({ gloss: '', pronunciation: '' })).toBeNull()
  })
})
