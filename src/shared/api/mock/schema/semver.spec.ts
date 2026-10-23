import { bumpBetween, compareSemver, nextVersion, parseSemver, type Semver } from './semver'

const v = (text: string): Semver => {
  const parsed = parseSemver(text)
  if (!parsed) throw new Error(`not a version: ${text}`)
  return parsed
}

describe('semantic versions (contract §2.1, §3.4)', () => {
  it('accepts MAJOR.MINOR.PATCH with an optional pre-release and refuses anything else', () => {
    expect(parseSemver('2.1.0')).toEqual({ major: 2, minor: 1, patch: 0, pre: [] })
    expect(parseSemver('3.0.0-beta.2')).toEqual({ major: 3, minor: 0, patch: 0, pre: ['beta', '2'] })
    for (const bad of ['', '1.0', '01.0.0', '1.0.0+build', 'v1.0.0', '1.0.0-']) expect(parseSemver(bad)).toBeNull()
  })

  it('orders by precedence, a pre-release below its release, numeric identifiers numerically', () => {
    const sorted = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0', '1.0.1', '1.1.0', '2.0.0']
    for (let i = 1; i < sorted.length; i += 1) expect(compareSemver(v(sorted[i - 1] ?? ''), v(sorted[i] ?? ''))).toBeLessThan(0)
    expect(compareSemver(v('2.1.0'), v('2.1.0'))).toBe(0)
  })

  it('names the bump between two versions and computes the next one, dropping a pre-release', () => {
    expect(bumpBetween(v('3.0.0'), v('4.0.0'))).toBe('major')
    expect(bumpBetween(v('3.0.0'), v('3.1.0'))).toBe('minor')
    expect(bumpBetween(v('3.0.0'), v('3.0.1'))).toBe('patch')
    expect(nextVersion(v('2.1.3-rc.1'), 'major')).toBe('3.0.0')
    expect(nextVersion(v('2.1.3'), 'minor')).toBe('2.2.0')
    expect(nextVersion(v('2.1.3'), 'patch')).toBe('2.1.4')
    expect(nextVersion(v('2.1.3-rc.1'), 'none')).toBe('2.1.3-rc.1')
  })
})
