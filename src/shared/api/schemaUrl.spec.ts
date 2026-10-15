import { hasUserinfo, schemaUrlFor } from './schemaUrl'

describe('schemaUrlFor (amended contract §4)', () => {
  it.each([
    ['http://localhost:8080/', 'http://localhost:8080/content-schema.json'],
    ['https://x.org/ftm?x=1', 'https://x.org/ftm/content-schema.json'],
    ['http://localhost:8080/index.html?x=1#y', 'http://localhost:8080/content-schema.json'],
    ['https://x.org/a/b.html', 'https://x.org/a/content-schema.json'],
    ['https://x.org/ftm/#play', 'https://x.org/ftm/content-schema.json'],
    ['https://x.org', 'https://x.org/content-schema.json'],
    ['https://user:secret@x.org/ftm/', 'https://x.org/ftm/content-schema.json'],
    ['https://x.org/v1.2/', 'https://x.org/v1.2/content-schema.json'],
  ])('derives the schema address of %s', (appUrl, expected) => {
    expect(schemaUrlFor(appUrl)).toBe(expected)
  })

  it.each(['', 'not a url', '/relative/', 'ftp://x.org/'])('has none for %j', (appUrl) => {
    expect(schemaUrlFor(appUrl)).toBeNull()
  })
})

describe('hasUserinfo', () => {
  it.each([
    ['https://user@x.org/', true],
    ['https://user:pw@x.org/', true],
    ['https://:pw@x.org/', true],
    ['https://x.org/', false],
    ['not a url', false],
  ])('%s → %s', (url, expected) => {
    expect(hasUserinfo(url)).toBe(expected)
  })
})
