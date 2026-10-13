import { schemaUrlFor } from './schemaUrl'

describe('schemaUrlFor (contract v2 §4)', () => {
  it.each([
    ['http://localhost:8080/', 'http://localhost:8080/content-schema.json'],
    ['https://x.org/ftm?x=1', 'https://x.org/ftm/content-schema.json'],
    ['https://x.org/ftm/#play', 'https://x.org/ftm/content-schema.json'],
    ['https://x.org', 'https://x.org/content-schema.json'],
    ['https://x.org/a/b/index.html', 'https://x.org/a/b/index.html/content-schema.json'],
  ])('derives the schema address of %s', (appUrl, expected) => {
    expect(schemaUrlFor(appUrl)).toBe(expected)
  })

  it.each(['', 'not a url', '/relative/', 'ftp://x.org/'])('has none for %j', (appUrl) => {
    expect(schemaUrlFor(appUrl)).toBeNull()
  })
})
