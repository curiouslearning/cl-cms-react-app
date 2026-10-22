/**
 * The pattern rules of contract §3.3: at most 512 characters, compiles as a JavaScript `u` regular expression, and no
 * catastrophic-backtracking shape: a quantifier with an upper bound above 1 applied to a group that contains such a
 * quantifier or an alternation, or a backreference. Adjacent overlapping quantifiers (`\s*\s*$`) are a known, accepted
 * residual risk (not detected).
 */

export const PATTERN_MAX = 512

export type PatternProblem = { readonly code: 'PATTERN_INVALID' | 'PATTERN_UNSAFE'; readonly reason: string }

interface Frame {
  /** The group's body has a quantifier with an upper bound above 1. */
  repeats: boolean
  /** The group's body has a `|`. */
  alternates: boolean
}

/** The upper bound of the quantifier at `i` (`Infinity`, a number), its length, or `null` when there is none. */
function quantifierAt(pattern: string, i: number): { readonly upper: number; readonly length: number } | null {
  const c = pattern[i]
  const lazy = (n: number) => (pattern[i + n] === '?' ? n + 1 : n)
  if (c === '*' || c === '+') return { upper: Infinity, length: lazy(1) }
  if (c === '?') return { upper: 1, length: lazy(1) }
  if (c === '{') {
    const match = /^\{(\d+)(,(\d*))?\}/.exec(pattern.slice(i))
    if (!match) return null
    const [whole, low = '0', comma, high] = match
    const upper = comma === undefined ? Number(low) : high ? Number(high) : Infinity
    return { upper, length: lazy(whole.length) }
  }
  return null
}

/** Why `pattern` is refused, or `null` when it is allowed. */
export function patternProblem(pattern: string): PatternProblem | null {
  if (pattern.length > PATTERN_MAX) return { code: 'PATTERN_INVALID', reason: `longer than ${String(PATTERN_MAX)} characters` }
  try {
    new RegExp(pattern, 'u')
  } catch (error) {
    return { code: 'PATTERN_INVALID', reason: error instanceof Error ? error.message : String(error) }
  }
  const stack: Frame[] = [{ repeats: false, alternates: false }]
  const top = () => stack[stack.length - 1] ?? { repeats: false, alternates: false }
  let i = 0
  while (i < pattern.length) {
    const c = pattern[i]
    if (c === '\\') {
      const next = pattern[i + 1] ?? ''
      if (/[1-9]/.test(next) || (next === 'k' && pattern[i + 2] === '<')) return { code: 'PATTERN_UNSAFE', reason: 'uses a backreference' }
      i += 2
    } else if (c === '[') {
      // A character class is one atom: skip to its unescaped `]`.
      i += 1
      if (pattern[i] === '^') i += 1
      if (pattern[i] === ']') i += 1
      while (i < pattern.length && pattern[i] !== ']') i += pattern[i] === '\\' ? 2 : 1
      i += 1
    } else if (c === '(') {
      stack.push({ repeats: false, alternates: false })
      i += 1
      if (pattern[i] === '?') {
        // (?: (?= (?! (?<= (?<! (?<name>
        const named = pattern[i + 1] === '<' && pattern[i + 2] !== '=' && pattern[i + 2] !== '!'
        if (named) i = pattern.indexOf('>', i) + 1
        else i += pattern[i + 1] === '<' ? 3 : 2
      }
      continue
    } else if (c === ')') {
      const group = stack.pop() ?? { repeats: false, alternates: false }
      i += 1
      const q = quantifierAt(pattern, i)
      if (q) {
        if (q.upper > 1 && (group.repeats || group.alternates)) {
          return { code: 'PATTERN_UNSAFE', reason: group.repeats ? 'repeats a group that repeats (nested quantifiers)' : 'repeats a group with alternatives' }
        }
        i += q.length
      }
      if (group.repeats || (q !== null && q.upper > 1)) top().repeats = true
      continue
    } else if (c === '|') {
      top().alternates = true
      i += 1
      continue
    } else {
      i += 1
    }
    // After an atom (escape, class or character): its quantifier.
    const q = quantifierAt(pattern, i)
    if (q) {
      if (q.upper > 1) top().repeats = true
      i += q.length
    }
  }
  return null
}
