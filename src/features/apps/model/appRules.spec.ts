import {
  appEditPath,
  appNameProblem,
  appPath,
  appUrlProblem,
  contentPath,
  isOutdated,
  newContentPath,
  readSchema,
  schemaFileName,
} from './appRules'

describe('app addresses (spec 008)', () => {
  it('encodes ids', () => {
    expect(appPath('app-ftm')).toBe('/apps/app-ftm')
    expect(appPath('a/b')).toBe('/apps/a%2Fb')
    expect(appEditPath('a b')).toBe('/apps/a%20b/edit')
    expect(contentPath('app-ftm', 'c/1')).toBe('/apps/app-ftm/contents/c%2F1')
    expect(newContentPath('app-ftm')).toBe('/apps/app-ftm/contents/new')
    expect(newContentPath('app-ftm', 'sw')).toBe('/apps/app-ftm/contents/new?lang=sw')
  })

  it('flags a content validated against another schema version as outdated', () => {
    expect(isOutdated({ schemaVersion: '1.0.0' }, { schemaVersion: '2.0.0' })).toBe(true)
    expect(isOutdated({ schemaVersion: '2.0.0' }, { schemaVersion: '2.0.0' })).toBe(false)
  })
})

describe('app rules (spec 008, US2 scenario 4)', () => {
  it.each([
    ['', 'Name is required.'],
    ['   ', 'Name is required.'],
    ['x'.repeat(101), 'Name must be at most 100 characters.'],
    [` ${'x'.repeat(100)} `, null],
    ['Feed The Monster', null],
  ])('name %j → %j', (name, problem) => {
    expect(appNameProblem(name)).toBe(problem)
  })

  const NOT_A_URL = 'URL must be an absolute http or https address, e.g. https://example.org/.'
  it.each([
    ['', 'URL is required.'],
    ['/play', NOT_A_URL],
    ['ftp://x.org/', NOT_A_URL],
    ['localhost:8080', NOT_A_URL],
    ['https://user:pw@x.org/', 'URL must not contain a username or password.'],
    ['https://user@x.org/', 'URL must not contain a username or password.'],
    ['http://localhost:8080/', null],
    [' https://x.org/ftm?lang=en ', null],
  ])('URL %j → %j', (url, problem) => {
    expect(appUrlProblem(url)).toBe(problem)
  })
})

describe('readSchema (spec 008, research R5; US2 scenarios 1–3)', () => {
  it('reads the version of a schema object', () => {
    const schema = { type: 'object', 'x-schema-version': '2.0.0' }
    expect(readSchema(JSON.stringify(schema))).toEqual({ ok: true, schema, version: '2.0.0' })
  })

  it('names the parser’s reason for text that isn’t JSON', () => {
    const reading = readSchema('{ nope')
    expect(reading.ok).toBe(false)
    expect(!reading.ok && reading.problem).toMatch(/^The file isn't valid JSON: .+/)
  })

  it.each([
    ['an array', '[]', 'The schema must be a JSON object.'],
    ['null', 'null', 'The schema must be a JSON object.'],
    ['no version', '{"type":"object"}', 'The schema has no string "x-schema-version".'],
    ['a numeric version', '{"x-schema-version":1}', 'The schema has no string "x-schema-version".'],
    ['an empty version', '{"x-schema-version":""}', 'The schema has no string "x-schema-version".'],
  ])('refuses %s', (_, text, problem) => {
    expect(readSchema(text)).toEqual({ ok: false, problem })
  })
})

describe('schemaFileName (spec 008, research R6)', () => {
  it.each([
    ['Feed The Monster', '1.0.0', 'feed-the-monster-schema-1.0.0.json'],
    ['  Ünïcode App!! ', '2.0.0-beta.1', 'n-code-app-schema-2.0.0-beta.1.json'],
    ['***', '1', 'app-schema-1.json'],
    ['Demo', '1/2', 'demo-schema-1-2.json'],
  ])('%j %j → %s', (name, version, file) => {
    expect(schemaFileName(name, version)).toBe(file)
  })
})
