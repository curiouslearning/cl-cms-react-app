import { addError, countErrors, issueLocation, parsePointer, routeIssues, type ErrorTree } from './documentIssues'

const doc = {
  title: 'Feed',
  OtherAudios: {},
  Levels: [{ LevelMeta: { LevelNumber: 0 }, Puzzles: [{ prompt: {} }] }, { LevelMeta: 3, Puzzles: [] }],
  'a/b': { '~x': 1 },
}

describe('parsePointer (RFC 6901)', () => {
  it.each([
    ['', []],
    ['/', []],
    ['/Levels/0/LevelMeta', ['Levels', '0', 'LevelMeta']],
    ['/a~1b/~0x', ['a/b', '~x']],
  ])('%j → %j', (pointer, segments) => {
    expect(parsePointer(pointer)).toEqual(segments)
  })
})

describe('issueLocation (spec 008, research R16)', () => {
  it.each([
    ['the root', { path: '', message: 'must be object' }, []],
    ['a field', { path: '/Levels/1/LevelMeta', message: 'must be object' }, ['Levels', '1', 'LevelMeta']],
    ['escaped keys', { path: '/a~1b/~0x', message: 'must be string' }, ['a/b', '~x']],
    ['a missing required property, on its field', { path: '', message: "must have required property 'majversion'" }, ['majversion']],
    [
      'a nested missing required property',
      { path: '/Levels/0/Puzzles/0/prompt', message: "must have required property 'PromptText'" },
      ['Levels', '0', 'Puzzles', '0', 'prompt', 'PromptText'],
    ],
  ])('resolves %s', (_, issue, at) => {
    expect(issueLocation(issue, doc)).toEqual(at)
  })

  it.each([
    ['an item that no longer exists', '/Levels/5/LevelMeta'],
    ['a key the document lacks', '/nope'],
    ['an index that isn’t a number', '/Levels/x'],
    ['a path through a scalar', '/title/0'],
  ])('leads nowhere for %s', (_, path) => {
    expect(issueLocation({ path, message: 'must be object' }, doc)).toBeNull()
  })
})

describe('routeIssues (spec 008, research R16)', () => {
  const issues = [
    { path: '', message: "must have required property 'majversion'" },
    { path: '/title', message: 'must NOT have fewer than 1 characters' },
    { path: '/Levels', message: 'must NOT have fewer than 3 items' },
    { path: '/Levels/1/LevelMeta', message: 'must be object' },
    { path: '/Levels/1/Puzzles', message: 'must NOT have fewer than 1 items' },
    { path: '/Levels/0', message: "must have required property 'Extra'" },
    { path: '/Levels/9', message: 'must be object' },
  ]

  it('sends root problems to the root form and item problems to their item, re-rooted', () => {
    const routed = routeIssues(issues, doc, ['Levels'])
    expect(routed.root).toEqual({
      majversion: { __errors: ["must have required property 'majversion'"] },
      title: { __errors: ['must NOT have fewer than 1 characters'] },
    })
    const levels = routed.collections.get('Levels')
    expect(levels?.own).toEqual(['must NOT have fewer than 3 items'])
    expect(levels?.items.get(1)).toEqual({
      LevelMeta: { __errors: ['must be object'] },
      Puzzles: { __errors: ['must NOT have fewer than 1 items'] },
    })
    expect(levels?.items.get(0)).toEqual({ Extra: { __errors: ["must have required property 'Extra'"] } })
    expect(levels?.items.has(9)).toBe(false)
  })

  it('keeps everything in the root form without collections', () => {
    expect(countErrors(routeIssues(issues, doc, []).root)).toBe(6)
  })
})

describe('error trees', () => {
  it('adds and counts messages', () => {
    const tree: ErrorTree = {}
    addError(tree, [], 'root')
    addError(tree, ['a', '0'], 'one')
    addError(tree, ['a', '0'], 'two')
    expect(tree).toEqual({ __errors: ['root'], a: { '0': { __errors: ['one', 'two'] } } })
    expect(countErrors(tree)).toBe(3)
    expect(countErrors(undefined)).toBe(0)
  })
})
