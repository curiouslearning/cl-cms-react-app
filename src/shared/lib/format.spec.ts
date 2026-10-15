import { fmtBytes, fmtFullTime, fmtShortTime, fmtTime, relativeDays, shortId } from './format'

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

describe('fmtShortTime (spec 005, D-2)', () => {
  it('shows date and minutes in local time, like the rest of the CMS', () => {
    expect(fmtShortTime('2026-10-06T04:41:00.000Z', 'Asia/Manila')).toBe('2026-10-06 12:41')
    expect(fmtShortTime('2026-10-06T04:41:00.000Z', 'America/New_York')).toBe('2026-10-06 00:41')
    expect(fmtShortTime('2026-10-06T23:59:00.000Z', 'Asia/Manila')).toBe('2026-10-07 07:59')
    expect(fmtShortTime('2026-09-30T12:34:56.000Z')).toBe('2026-09-30 12:34') // the browser's zone: Jest runs in UTC
  })

  it('shows nothing for a missing time and the raw value for an unparseable one', () => {
    expect(fmtShortTime(null)).toBe('')
    expect(fmtShortTime('soon')).toBe('soon')
  })
})

describe('fmtFullTime (spec 005, D-2)', () => {
  it('gives the full local date and time with the time zone', () => {
    const full = fmtFullTime('2026-10-06T04:41:00.000Z', 'Asia/Manila')
    expect(full).toMatch(/October 6, 2026/)
    expect(full).toMatch(/12:41:00/)
    expect(full).toMatch(/GMT\+8/)
    expect(fmtFullTime(null)).toBe('')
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
