import { DEFAULT_VIEW, parseView, queryOf, writeView } from './auditParams'

const read = (query: string) => parseView(new URLSearchParams(query))

describe('the audit log address (Git Issue 171)', () => {
  it('reads the page and the open entry, and a bad page as the first', () => {
    expect(read('')).toEqual(DEFAULT_VIEW)
    expect(read('page=3&entry=e1')).toEqual({ ...DEFAULT_VIEW, page: 3, entry: 'e1' })
    for (const page of ['0', '-1', '1.5', 'x', '99999999999']) expect(read(`page=${page}`).page).toBe(1)
  })

  it('writes only what is not the default, and reads it back', () => {
    expect(writeView(DEFAULT_VIEW).toString()).toBe('')
    const view = { ...DEFAULT_VIEW, page: 2, entry: 'e1' }
    expect(parseView(writeView(view))).toEqual(view)
  })

  it('asks for the 50 entries of the page', () => {
    expect(queryOf({ ...DEFAULT_VIEW, page: 3 })).toEqual({ limit: 50, offset: 100 })
  })
})
