import { DEFAULT_VIEW, isDay, isFiltered, parseView, queryOf, writeView } from './auditParams'

const read = (query: string) => parseView(new URLSearchParams(query))

describe('the audit log address (Git Issue 171)', () => {
  it('reads the page and the open entry, and a bad page as the first', () => {
    expect(read('')).toEqual(DEFAULT_VIEW)
    expect(read('page=3&entry=e1')).toEqual({ ...DEFAULT_VIEW, page: 3, entry: 'e1' })
    for (const page of ['0', '-1', '1.5', 'x', '99999999999']) expect(read(`page=${page}`).page).toBe(1)
  })

  it('writes only what is not the default, and reads it back', () => {
    expect(writeView(DEFAULT_VIEW).toString()).toBe('')
    const view = { person: 'u1', record: 'library', from: '2026-12-01', to: '2026-12-02', page: 2, entry: 'e1' }
    expect(parseView(writeView(view))).toEqual(view)
  })

  it('asks for the 50 entries of the page', () => {
    expect(queryOf({ ...DEFAULT_VIEW, page: 3 })).toEqual({ limit: 50, offset: 100 })
  })

  it('takes a real day from 2000 on, and drops anything else', () => {
    expect(isDay('2028-02-29')).toBe(true)
    // A year half typed ("0202" on the way to 2026), a day that does not exist, and no day at all.
    for (const day of ['0202-12-01', '2026-02-30', '2026-13-01', '2026-1-1', 'today', '']) expect(isDay(day)).toBe(false)
    expect(read('from=2026-02-30&to=2026-03-01')).toEqual({ ...DEFAULT_VIEW, to: '2026-03-01' })
  })

  it('asks for whole local days: from the start of the first to the start of the day after the last', () => {
    const query = queryOf({ ...DEFAULT_VIEW, person: 'u1', record: 'library', from: '2026-02-28', to: '2026-02-28' })
    expect(query).toEqual({
      limit: 50,
      offset: 0,
      actor: 'u1',
      recordType: 'library',
      from: new Date(2026, 1, 28).toISOString(),
      to: new Date(2026, 2, 1).toISOString(),
    })
  })

  it('counts any filter as filtered, not the page or the open entry', () => {
    expect(isFiltered({ ...DEFAULT_VIEW, page: 2, entry: 'e1' })).toBe(false)
    for (const filter of [{ person: 'u1' }, { record: 'app' }, { from: '2026-12-01' }, { to: '2026-12-01' }]) {
      expect(isFiltered({ ...DEFAULT_VIEW, ...filter })).toBe(true)
    }
  })
})
