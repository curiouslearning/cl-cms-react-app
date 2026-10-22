import { contentNameProblem, formatIssue, issueText } from './contentRules'

describe('content rules (spec 008, US4 scenario 9)', () => {
  it.each([
    ['', 'Name is required.'],
    ['  ', 'Name is required.'],
    ['x'.repeat(101), 'Name must be at most 100 characters.'],
    ['English – starter levels', null],
  ])('name %j → %j', (name, problem) => {
    expect(contentNameProblem(name)).toBe(problem)
  })

  it.each([
    [{ path: '', message: 'must be object' }, '(document): must be object'],
    [{ path: '/', message: "must have required property 'title'" }, "(document): must have required property 'title'"],
    [{ path: '/Levels/0/LevelMeta', message: 'must be object' }, '/Levels/0/LevelMeta: must be object'],
  ])('formats %j as a path: message line', (issue, line) => {
    expect(formatIssue(issue)).toBe(line)
  })
})

describe('reference problems in words (spec 013, US5 scenario 6)', () => {
  it('explains REFERENCE_NOT_FOUND and REFERENCE_WRONG_LANGUAGE, keeping the server’s message', () => {
    expect(issueText({ path: '/a', message: 'The grapheme x does not exist.', code: 'REFERENCE_NOT_FOUND' })).toBe(
      'The chosen item no longer exists in the CMS. Choose another. (The grapheme x does not exist.)',
    )
    expect(formatIssue({ path: '/a', message: 'Other language.', code: 'REFERENCE_WRONG_LANGUAGE' })).toBe(
      '/a: The chosen item belongs to another language. Choose one of the content’s language. (Other language.)',
    )
    expect(issueText({ path: '/a', message: 'must be string', code: 'SOMETHING_ELSE' })).toBe('must be string')
  })
})
