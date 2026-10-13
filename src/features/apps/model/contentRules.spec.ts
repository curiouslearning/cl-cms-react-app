import { contentNameProblem, formatIssue, parseDocument } from './contentRules'

describe('content rules (spec 008, US4 scenario 9)', () => {
  it.each([
    ['', 'Name is required.'],
    ['  ', 'Name is required.'],
    ['x'.repeat(101), 'Name must be at most 100 characters.'],
    ['English – starter levels', null],
  ])('name %j → %j', (name, problem) => {
    expect(contentNameProblem(name)).toBe(problem)
  })

  it('parses JSON documents of any kind', () => {
    expect(parseDocument('{"title":"x"}')).toEqual({ ok: true, value: { title: 'x' } })
    expect(parseDocument(' [1] ')).toEqual({ ok: true, value: [1] })
  })

  it('names the parser’s reason for text that isn’t JSON', () => {
    const parsed = parseDocument('{')
    expect(parsed.ok).toBe(false)
    expect(!parsed.ok && parsed.problem).toMatch(/^The document isn't valid JSON: .+/)
  })

  it.each([
    [{ path: '', message: 'must be object' }, '(document): must be object'],
    [{ path: '/', message: "must have required property 'title'" }, "(document): must have required property 'title'"],
    [{ path: '/Levels/0/LevelMeta', message: 'must be object' }, '/Levels/0/LevelMeta: must be object'],
  ])('formats %j as a path: message line', (issue, line) => {
    expect(formatIssue(issue)).toBe(line)
  })
})
