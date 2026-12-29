import { DEFAULT_VIEW, offsetOf, PAGE_SIZE, pageCount, parseView, typeOf, withTab, writeView, type LibraryView } from './libraryParams'

const parse = (query: string) => parseView(new URLSearchParams(query))

describe('library view <-> URL (spec 016, FR-004)', () => {
  it('defaults to the first tab, any audio, any app, no search, page 1, nothing selected', () => {
    expect(parse('')).toEqual(DEFAULT_VIEW)
    expect(DEFAULT_VIEW).toEqual({ tab: 'letters', audio: 'any', mediaDrafts: 'any', review: 'any', usedBy: 'any', q: '', page: 1, asset: null })
  })

  it('reads every parameter', () => {
    expect(parse('tab=words&audio=missing&mediaDrafts=pending&review=problemFound&usedBy=none&q=kit&page=2&asset=abc')).toEqual({
      tab: 'words',
      audio: 'missing',
      mediaDrafts: 'pending',
      review: 'problemFound',
      usedBy: 'none',
      q: 'kit',
      page: 2,
      asset: 'abc',
    })
    expect(parse('usedBy=app-1&audio=linked')).toMatchObject({ usedBy: 'app-1', audio: 'linked' })
    expect(parse('review=changed').review).toBe('changed')
  })

  it('falls back to the defaults for unknown values', () => {
    expect(parse('tab=nope&audio=maybe&mediaDrafts=maybe&review=maybe&usedBy=&page=0&asset=')).toEqual(DEFAULT_VIEW)
    expect(parse('page=-3').page).toBe(1)
    expect(parse('page=2.5').page).toBe(1)
    expect(parse('page=abc').page).toBe(1)
    expect(parse('usedBy=any').usedBy).toBe('any')
  })

  it('reads a page from 1 to a million and falls back to page 1 beyond it', () => {
    expect(parse('page=1000000').page).toBe(1_000_000)
    expect(parse('page=1000001').page).toBe(1)
    expect(parse('page=99999999999999999999').page).toBe(1)
  })

  it('clips the search to 100 characters', () => {
    expect(parse(`q=${'x'.repeat(150)}`).q).toHaveLength(100)
    expect(writeView({ ...DEFAULT_VIEW, q: 'y'.repeat(150) }).get('q')).toHaveLength(100)
  })

  it('cuts the search on characters, not UTF-16 units (T028)', () => {
    const cut = parse(`q=${'😀'.repeat(150)}`).q
    expect(Array.from(cut)).toHaveLength(100)
    expect(cut).toBe('😀'.repeat(100))
    expect(writeView({ ...DEFAULT_VIEW, q: '😀'.repeat(150) }).get('q')).toBe('😀'.repeat(100))
  })

  it('writes the tab and only the values that are not defaults, in a stable order', () => {
    expect(writeView(DEFAULT_VIEW).toString()).toBe('tab=letters')
    const view: LibraryView = { tab: 'words', audio: 'missing', mediaDrafts: 'none', review: 'notReviewed', usedBy: 'none', q: 'kit', page: 2, asset: 'abc' }
    expect(writeView(view).toString()).toBe('tab=words&audio=missing&mediaDrafts=none&review=notReviewed&usedBy=none&q=kit&page=2&asset=abc')
    expect(writeView({ ...view, asset: null, page: 1, mediaDrafts: 'any', review: 'any' }).toString()).toBe('tab=words&audio=missing&usedBy=none&q=kit')
  })

  it('round-trips a view', () => {
    const view: LibraryView = { tab: 'sentences', audio: 'linked', mediaDrafts: 'pending', review: 'aiChecked', usedBy: 'a b&c', q: 'a&b=c', page: 7, asset: 'x' }
    expect(parseView(writeView(view))).toEqual(view)
  })

  it('clears everything but the tab when the tab changes, and keeps the view when it does not', () => {
    const view: LibraryView = { tab: 'words', audio: 'missing', mediaDrafts: 'pending', review: 'aiChecked', usedBy: 'none', q: 'kit', page: 2, asset: 'abc' }
    expect(withTab(view, 'syllables')).toEqual({ ...DEFAULT_VIEW, tab: 'syllables' })
    expect(withTab(view, 'words')).toEqual(view)
  })

  it('maps a tab to its asset type', () => {
    expect(typeOf('letters')).toBe('grapheme')
    expect(typeOf('sentences')).toBe('sentence')
  })
})

describe('paging helpers', () => {
  it('uses 50 rows a page', () => {
    expect(PAGE_SIZE).toBe(50)
    expect([offsetOf(1), offsetOf(2), offsetOf(15)]).toEqual([0, 50, 700])
  })

  it('counts pages, at least one', () => {
    expect([0, 1, 50, 51, 742].map(pageCount)).toEqual([1, 1, 1, 2, 15])
  })
})
