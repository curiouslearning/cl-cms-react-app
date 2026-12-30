import type { ReviewCheck } from '@/shared/api'

import { answerOf, answerProblem, isChanged, unsavedText, verdictsFor } from './answers'

const check: ReviewCheck = { id: 'c1', subject: 'text', soundId: null, verdict: 'problem', comment: 'Wrong', answeredAt: '2026-09-30T09:00:00.000Z', answeredBy: null }

describe('answers being written (Git Issue 62)', () => {
  it('shows what is written before what was answered, and knows when it differs', () => {
    expect(answerOf(check, {})).toEqual({ verdict: 'problem', comment: 'Wrong' })
    expect(isChanged(check, {})).toBe(false)
    expect(isChanged(check, { c1: { verdict: 'problem', comment: ' Wrong ' } })).toBe(false)
    expect(isChanged(check, { c1: { verdict: 'ok', comment: 'Wrong' } })).toBe(true)
    expect(isChanged({ ...check, verdict: null, comment: null }, { c1: { verdict: null, comment: 'Half' } })).toBe(true)
  })

  it('needs an answer, and a comment for a problem or a skip', () => {
    expect(answerProblem({ verdict: null, comment: 'x' })).toBe('Choose an answer')
    expect(answerProblem({ verdict: 'problem', comment: ' ' })).toBe('Say what the problem is')
    expect(answerProblem({ verdict: 'skipped', comment: '' })).toBe("Say why you can't check it")
    expect(answerProblem({ verdict: 'ok', comment: '' })).toBeNull()
    expect(answerProblem({ verdict: 'skipped', comment: 'x' })).toBeNull()
  })

  it('offers skipping until a review status was set, and only skipping for what is gone', () => {
    const open = { ...check, verdict: null }
    expect(verdictsFor(open, true)).toEqual(['ok', 'problem', 'skipped'])
    expect(verdictsFor({ ...check, verdict: 'skipped' }, true)).toEqual(['ok', 'problem', 'skipped'])
    expect(verdictsFor(check, true)).toEqual(['ok', 'problem'])
    expect(verdictsFor(open, false)).toEqual(['skipped'])
    expect(verdictsFor(check, false)).toEqual([])
  })

  it('says what of an answer is not saved', () => {
    expect(unsavedText(check, {})).toBeNull()
    expect(unsavedText(check, { c1: { verdict: 'problem', comment: 'Wrong ' } })).toBeNull()
    expect(unsavedText(check, { c1: { verdict: 'skipped', comment: ' Unknown word ' } })).toBe("I can't check this. Unknown word")
    expect(unsavedText(check, { c1: { verdict: 'ok', comment: '' } })).toBe('Yes')
    expect(unsavedText(check, { c1: { verdict: null, comment: 'Half' } })).toBe('Half')
  })
})
