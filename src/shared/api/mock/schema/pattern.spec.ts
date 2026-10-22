import { patternProblem } from './pattern'

describe('pattern rules (contract §3.3)', () => {
  it('allows FTM’s patterns and ordinary ones', () => {
    for (const ok of ['^\\s*https?://\\S+$', '^-?[0-9]+$', '^[a-z]{2,3}$', '(ab)?c', '(?:ab){2}', '[(+*)]+', '^(?<word>\\w+)$', '(a)(b)+'])
      expect(patternProblem(ok)).toBeNull()
  })

  it('refuses a pattern that does not compile with the u flag, or is too long (PATTERN_INVALID)', () => {
    expect(patternProblem('(')).toMatchObject({ code: 'PATTERN_INVALID' })
    expect(patternProblem('\\p{Nope}')).toMatchObject({ code: 'PATTERN_INVALID' })
    expect(patternProblem('a'.repeat(513))).toMatchObject({ code: 'PATTERN_INVALID', reason: 'longer than 512 characters' })
    expect(patternProblem('a'.repeat(512))).toBeNull()
  })

  it('refuses nested quantifiers, repeated alternations and backreferences (PATTERN_UNSAFE)', () => {
    for (const unsafe of ['(a+)+', '(\\w*)*', '(?:x{2,})+', '(a|ab)*', '((a)+b)*', '(a{1,3}){2,}', '(.*a){3}'])
      expect(patternProblem(unsafe)).toMatchObject({ code: 'PATTERN_UNSAFE' })
    expect(patternProblem('(a)\\1')).toMatchObject({ code: 'PATTERN_UNSAFE', reason: 'uses a backreference' })
    expect(patternProblem('(?<x>a)\\k<x>')).toMatchObject({ code: 'PATTERN_UNSAFE' })
  })

  it('does not detect adjacent overlapping quantifiers (the accepted residual risk)', () => {
    expect(patternProblem('\\s*\\s*$')).toBeNull()
  })
})
