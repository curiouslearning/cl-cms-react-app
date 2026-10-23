/**
 * Semantic versions as the contract uses them (§2.1, §3.4): `MAJOR.MINOR.PATCH[-pre]`, compared by semantic-version
 * precedence (semver 2.0.0 §11).
 */

export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/

export interface Semver {
  readonly major: number
  readonly minor: number
  readonly patch: number
  /** Pre-release identifiers; empty for a release. */
  readonly pre: readonly string[]
}

export function parseSemver(text: string): Semver | null {
  const match = SEMVER.exec(text)
  if (!match) return null
  const [, major = '0', minor = '0', patch = '0', pre] = match
  return { major: Number(major), minor: Number(minor), patch: Number(patch), pre: pre ? pre.slice(1).split('.') : [] }
}

const NUMERIC = /^\d+$/

function comparePre(a: readonly string[], b: readonly string[]): number {
  if (!a.length || !b.length) return b.length - a.length // a release is higher than a pre-release
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const x = a[i]
    const y = b[i]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (x === y) continue
    const xn = NUMERIC.test(x)
    const yn = NUMERIC.test(y)
    if (xn && yn) return Number(x) - Number(y)
    if (xn) return -1
    if (yn) return 1
    return x < y ? -1 : 1
  }
  return 0
}

/** < 0, 0 or > 0 as `a` is lower than, equal to or higher than `b`. */
export function compareSemver(a: Semver, b: Semver): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch || comparePre(a.pre, b.pre)
}

export type Bump = 'patch' | 'minor' | 'major'

/** The bump from `from` to a greater `to`: major if X grew, minor if only Y grew, else patch (contract §3.4 rule 4). */
export function bumpBetween(from: Semver, to: Semver): Bump {
  if (to.major > from.major) return 'major'
  if (to.minor > from.minor) return 'minor'
  return 'patch'
}

/** The next version after `current` for a bump (contract §3.4: a pre-release suffix is dropped). */
export function nextVersion(current: Semver, bump: Bump | 'none'): string {
  switch (bump) {
    case 'major':
      return `${String(current.major + 1)}.0.0`
    case 'minor':
      return `${String(current.major)}.${String(current.minor + 1)}.0`
    case 'patch':
      return `${String(current.major)}.${String(current.minor)}.${String(current.patch + 1)}`
    case 'none':
      return format(current)
    default: {
      const unknown: never = bump
      return unknown
    }
  }
}

export function format(version: Semver): string {
  const base = `${String(version.major)}.${String(version.minor)}.${String(version.patch)}`
  return version.pre.length ? `${base}-${version.pre.join('.')}` : base
}
