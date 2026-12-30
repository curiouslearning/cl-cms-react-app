import { DEFAULT_VIEW, libraryPath, parseView, writeView } from './worklistParams'

const parse = (query: string) => parseView(new URLSearchParams(query))

describe('the worklist in the address (Git Issue 41)', () => {
  it('reads the kind, the game and the page, and writes back only what is not a default', () => {
    const view = { type: 'word', neededBy: 'word-garden::en', page: 3 } as const
    expect(parse('type=word&neededBy=word-garden%3A%3Aen&page=3')).toEqual(view)
    expect(writeView(view).toString()).toBe('type=word&neededBy=word-garden%3A%3Aen&page=3')
    expect(writeView(DEFAULT_VIEW).toString()).toBe('')
  })

  it.each(['', 'type=phoneme', 'type=nope&neededBy=&page=0', 'page=1.5', 'page=x', 'page=99999999999'])('reads "%s" as the whole list, page 1', (query) => {
    expect(parse(query)).toEqual(DEFAULT_VIEW)
  })

  it.each([
    ['grapheme', '/library?tab=letters&asset=a1'],
    ['syllable', '/library?tab=syllables&asset=a1'],
    ['word', '/library?tab=words&asset=a1'],
    ['sentence', '/library?tab=sentences&asset=a1'],
  ] as const)('finds a %s in the library at %s', (type, path) => {
    expect(libraryPath({ type, id: 'a1' })).toBe(path)
  })
})
