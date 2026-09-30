import { fmtBytes, fmtShortTime, fmtTime, relativeDays, shortId } from './format'

describe('fmtBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1536, '1.5 KB'],
    [1572864, '1.5 MB'],
    [5 * 1024 ** 4, '5120.0 GB'],
  ])('formats %d bytes as %s', (bytes, expected) => {
    expect(fmtBytes(bytes)).toBe(expected)
  })
})

describe('fmtTime', () => {
  it('shows a dash when there is no value', () => {
    expect(fmtTime(null)).toBe('—')
    expect(fmtTime('')).toBe('—')
  })

  it('returns unparseable values unchanged', () => {
    expect(fmtTime('not a date')).toBe('not a date')
  })

  it('formats ISO strings with the locale', () => {
    expect(fmtTime('2026-09-30T12:00:00Z')).toBe(new Date('2026-09-30T12:00:00Z').toLocaleString())
  })
})

describe('fmtShortTime', () => {
  it('keeps date and minutes', () => {
    expect(fmtShortTime('2026-09-30T12:34:56.000Z')).toBe('2026-09-30 12:34')
    expect(fmtShortTime(null)).toBe('')
  })
})

describe('relativeDays', () => {
  it.each([
    [0, 'today'],
    [1, '1 day ago'],
    [3, '3 days ago'],
  ])('labels %d as %s', (days, expected) => {
    expect(relativeDays(days)).toBe(expected)
  })
})

describe('shortId', () => {
  it('shortens long ids and keeps short ones', () => {
    expect(shortId('abcdefghijklmnopqrstuvwxyz')).toBe('abcdefgh…uvwxyz')
    expect(shortId(42)).toBe('42')
    expect(shortId(null)).toBe('')
  })
})
