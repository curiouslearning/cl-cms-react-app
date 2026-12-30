import type { ReviewAssignmentItem, ReviewCheck } from '@/shared/api'

import { finishedText, itemText, nextOpenItem, progressText, questionOf } from './assignmentWords'

const check = (over: Partial<ReviewCheck> = {}): ReviewCheck => ({ id: 'c', subject: 'text', soundId: null, verdict: null, comment: null, answeredAt: null, answeredBy: null, ...over })
const item = (assetId: string, ...checks: ReviewCheck[]): ReviewAssignmentItem => ({ assetId, type: 'word', text: assetId, deleted: false, checks })

describe('review assignments in words (Git Issue 62)', () => {
  it('says the progress, with the problems only when there are some', () => {
    expect(progressText({ items: 200, done: 12, problems: 3 })).toBe('12 of 200 done, 3 with a problem')
    expect(progressText({ items: 3, done: 0, problems: 0 })).toBe('0 of 3 done')
  })

  it('calls an item open until every check is answered, then says what was found', () => {
    expect(itemText(item('a', check(), check()))).toBe('To do')
    expect(itemText(item('a', check({ verdict: 'problem' }), check()))).toBe('Part done')
    expect(itemText(item('a', check({ verdict: 'problem' }), check({ verdict: 'ok' })))).toBe('Problem')
    expect(itemText(item('a', check({ verdict: 'skipped' }), check({ verdict: 'ok' })))).toBe('Done')
  })

  it('says at the end what is still marked changed', () => {
    expect(finishedText(0)).toBe('Saved. No item is left to check.')
    expect(finishedText(1)).toBe('Saved. 1 item changed since its review.')
    expect(finishedText(2)).toBe('Saved. 2 items changed since their review.')
  })

  it('asks about what is shown, and names the recording when there are several', () => {
    const shown = { type: 'word', gloss: null, imageUrl: null, recordings: [] } as const
    expect(questionOf(check(), shown)).toBe('Is the word right?')
    expect(questionOf(check(), { ...shown, gloss: 'cat' })).toBe('Are the word and its meaning right?')
    expect(questionOf(check(), { ...shown, gloss: 'cat', imageUrl: '/i' })).toBe('Are the word, its meaning and its picture right?')
    const recordings = [{ soundId: 's', label: '/a/', audioVersionId: 'v', changedSince: false, fileUrl: '/f' }]
    expect(questionOf(check({ subject: 'recording', soundId: 's' }), { ...shown, recordings })).toBe('Is the recording of /a/ right?')
    expect(questionOf(check({ subject: 'recording', soundId: null }), { ...shown, recordings })).toBe('Is the recording right?')
  })

  it('goes to the next open item, round to the start, and never back to the same one', () => {
    const [a, b, c] = [item('a', check()), item('b', check({ verdict: 'ok' })), item('c', check())]
    expect(nextOpenItem([a, b, c], 'a')).toBe(c)
    expect(nextOpenItem([a, b, c], 'c')).toBe(a)
    expect(nextOpenItem([b, c], 'c')).toBeNull()
    const half = item('d', check({ verdict: 'ok' }), check())
    expect(nextOpenItem([b, half, c], 'c')).toBe(half)
  })
})
