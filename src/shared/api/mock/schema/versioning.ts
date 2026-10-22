import type { Definition, DefinitionNode, Field, Problem, SchemaChange, UnionOption, VersionSuggestion } from '../../types'
import { canonical } from './canonical'
import { child } from './pointer'
import { bumpBetween, compareSemver, nextVersion, parseSemver, type Bump } from './semver'

/**
 * The version suggestion of contract §3.4: both definitions are expanded (refs replaced where used), nodes are paired
 * by instance path (fields by key, `[]` for items, `{}` for map values), and each difference is breaking (→ major),
 * additive (→ minor) or annotation-only (→ patch). Changes are listed in pre-order of the new definition; removals after
 * them.
 */

interface Side {
  readonly definition: Definition
  readonly node: DefinitionNode
  /** Pointer into this side's definition (after following refs). */
  readonly at: string
  readonly stack: readonly string[]
  /** Position of this node in the pre-order of the OLD definition (meaningful on the old side only). */
  readonly order: readonly number[]
}

/** A removal and its position in the old definition's pre-order (contract §3.4: removals in pre-order of the old). */
interface Removal {
  readonly order: readonly number[]
  readonly change: SchemaChange
}

/** Lexicographic order of pre-order positions; a node comes before its descendants. */
function byOrder(a: Removal, b: Removal): number {
  for (let i = 0; i < Math.min(a.order.length, b.order.length); i += 1) {
    const d = (a.order[i] ?? 0) - (b.order[i] ?? 0)
    if (d !== 0) return d
  }
  return a.order.length - b.order.length
}

const PRIMITIVES = ['string', 'integer', 'number', 'boolean'] as const

class Comparer {
  readonly breaking: SchemaChange[] = []
  readonly additive: SchemaChange[] = []
  private readonly removals: Removal[] = []

  /** The removals in pre-order of the old definition. */
  removed(): SchemaChange[] {
    return [...this.removals].sort(byOrder).map((r) => r.change)
  }

  /** Follows refs; a ref that closes a cycle stays a ref (compared by name). */
  private resolve(side: Side): Side {
    const { node } = side
    if (node.type !== 'ref' || side.stack.includes(node.definition)) return side
    const target = side.definition.definitions[node.definition]
    if (target === undefined) return side
    return this.resolve({ ...side, node: target, at: `/definitions/${node.definition}`, stack: [...side.stack, node.definition] })
  }

  private add(list: 'breaking' | 'additive', code: string, path: string, at: string, message: string): void {
    this[list].push({ code, path, at, message })
  }

  private lower(code: { tight: string; loose: string }, name: string, before: number | undefined, after: number | undefined, path: string, at: string): void {
    if (before === after) return
    if (after !== undefined && (before === undefined || after > before)) {
      this.add('breaking', code.tight, path, at, `${name} ${before === undefined ? `added (${String(after)})` : `raised from ${String(before)} to ${String(after)}`}.`)
    } else this.add('additive', code.loose, path, at, `${name} ${after === undefined ? `removed (was ${String(before)})` : `lowered from ${String(before)} to ${String(after)}`}.`)
  }

  private upper(code: { tight: string; loose: string }, name: string, before: number | undefined, after: number | undefined, path: string, at: string): void {
    if (before === after) return
    if (after !== undefined && (before === undefined || after < before)) {
      this.add('breaking', code.tight, path, at, `${name} ${before === undefined ? `added (${String(after)})` : `lowered from ${String(before)} to ${String(after)}`}.`)
    } else this.add('additive', code.loose, path, at, `${name} ${after === undefined ? `removed (was ${String(before)})` : `raised from ${String(before)} to ${String(after)}`}.`)
  }

  private pattern(before: string | undefined, after: string | undefined, path: string, at: string): void {
    if (before === after) return
    if (after === undefined) this.add('additive', 'CONSTRAINT_LOOSENED', path, at, `pattern removed (was ${JSON.stringify(before)}).`)
    else this.add('breaking', 'PATTERN_CHANGED', path, at, before === undefined ? `pattern added (${JSON.stringify(after)}).` : `pattern changed from ${JSON.stringify(before)} to ${JSON.stringify(after)}.`)
  }

  /** Constraints shared by nodes and union options of the same primitive type. */
  private constraints(o: DefinitionNode | UnionOption, n: DefinitionNode | UnionOption, path: string, at: string, prefix = ''): void {
    const codes = { tight: 'CONSTRAINT_TIGHTENED', loose: 'CONSTRAINT_LOOSENED' }
    if ((o.type === 'string' && n.type === 'string')) {
      this.lower(codes, `${prefix}minLength`, o.minLength, n.minLength, path, at)
      this.upper(codes, `${prefix}maxLength`, o.maxLength, n.maxLength, path, at)
      this.pattern(o.pattern, n.pattern, path, at)
    } else if ((o.type === 'integer' || o.type === 'number') && (n.type === 'integer' || n.type === 'number')) {
      this.lower(codes, `${prefix}minimum`, o.minimum, n.minimum, path, at)
      this.upper(codes, `${prefix}maximum`, o.maximum, n.maximum, path, at)
    }
  }

  /** Whether union option `o` accepts everything primitive `p` does (same type, constraints not tighter). */
  private notTighter(p: DefinitionNode, o: UnionOption): boolean {
    const atMost = (a: number | undefined, b: number | undefined) => a === undefined || (b !== undefined && a <= b)
    const atLeast = (a: number | undefined, b: number | undefined) => a === undefined || (b !== undefined && a >= b)
    if (p.type === 'string' && o.type === 'string') return atMost(o.minLength, p.minLength) && atLeast(o.maxLength, p.maxLength) && (o.pattern === undefined || o.pattern === p.pattern)
    if ((p.type === 'integer' || p.type === 'number') && o.type === p.type) return atMost(o.minimum, p.minimum) && atLeast(o.maximum, p.maximum)
    return p.type === 'boolean' && o.type === 'boolean'
  }

  private fields(o: Side, oldFields: readonly Field[], n: Side, newFields: readonly Field[], path: string): void {
    newFields.forEach((field, i) => {
      const fieldPath = child(path, field.key)
      const at = `${n.at}/fields/${String(i)}/node`
      const before = oldFields.findIndex((f) => f.key === field.key)
      const old = oldFields[before]
      if (old === undefined) {
        if (field.required) this.add('breaking', 'REQUIRED_FIELD_ADDED', fieldPath, at, `New required field "${field.key}".`)
        else this.add('additive', 'OPTIONAL_FIELD_ADDED', fieldPath, at, `New optional field "${field.key}".`)
        return
      }
      if (!old.required && field.required) this.add('breaking', 'FIELD_NOW_REQUIRED', fieldPath, at, `"${field.key}" is now required.`)
      if (old.required && !field.required) this.add('additive', 'FIELD_NOW_OPTIONAL', fieldPath, at, `"${field.key}" is now optional.`)
      this.compare({ ...o, node: old.node, at: `${o.at}/fields/${String(before)}/node`, order: [...o.order, before] }, { ...n, node: field.node, at }, fieldPath)
    })
    oldFields.forEach((old, i) => {
      if (!newFields.some((f) => f.key === old.key)) {
        this.removals.push({
          order: [...o.order, i],
          change: { code: 'FIELD_REMOVED', path: child(path, old.key), message: `The field "${old.key}" was removed (or renamed).` },
        })
      }
    })
  }

  compare(oldSide: Side, newSide: Side, path: string): void {
    const o = this.resolve(oldSide)
    const n = this.resolve(newSide)
    const before = o.node
    const after = n.node
    const at = n.at
    if (before.type === 'ref' || after.type === 'ref') {
      // A cycle: compared by the definition it uses.
      if (canonical(before) !== canonical(after)) this.add('breaking', 'TYPE_CHANGED', path, at, `The type changed.`)
      return
    }
    if (before.type === 'raw' || after.type === 'raw') {
      if (before.type !== after.type || canonical(before) !== canonical(after)) {
        this.add('breaking', 'RAW_CHANGED', path, at, before.type === after.type ? 'The as-is fragment changed.' : `The node ${after.type === 'raw' ? 'became' : 'is no longer'} an as-is fragment.`)
      }
      return
    }
    if (before.type !== after.type) {
      this.typeChange(o, n, path)
      return
    }
    switch (before.type) {
      case 'string':
      case 'integer':
      case 'number':
        this.constraints(before, after, path, at)
        return
      case 'boolean':
        return
      case 'enum': {
        if (after.type !== 'enum') return
        const has = (list: readonly unknown[], v: unknown) => list.some((x) => x === v)
        for (const v of before.values) if (!has(after.values, v)) this.add('breaking', 'ENUM_VALUE_REMOVED', path, at, `The choice ${JSON.stringify(v)} was removed.`)
        for (const v of after.values) if (!has(before.values, v)) this.add('additive', 'ENUM_VALUE_ADDED', path, at, `New choice ${JSON.stringify(v)}.`)
        return
      }
      case 'union': {
        if (after.type !== 'union') return
        for (const option of before.options) {
          const match = after.options.find((x) => x.type === option.type)
          if (match === undefined) this.add('breaking', 'UNION_OPTION_REMOVED', path, at, `The ${option.type} option was removed.`)
          else this.constraints(option, match, path, at, `${option.type} option `)
        }
        for (const option of after.options) {
          if (!before.options.some((x) => x.type === option.type)) this.add('additive', 'UNION_OPTION_ADDED', path, at, `New ${option.type} option.`)
        }
        return
      }
      case 'reference': {
        if (after.type !== 'reference') return
        for (const kind of before.to) if (!after.to.includes(kind)) this.add('breaking', 'REFERENCE_KIND_REMOVED', path, at, `It no longer accepts a ${kind}.`)
        for (const kind of after.to) if (!before.to.includes(kind)) this.add('additive', 'REFERENCE_KIND_ADDED', path, at, `It now accepts a ${kind}.`)
        return
      }
      case 'object':
        if (after.type === 'object') this.fields(o, before.fields, n, after.fields, path)
        return
      case 'map':
        if (after.type !== 'map') return
        this.fields(o, before.fields ?? [], n, after.fields ?? [], path)
        this.compare({ ...o, node: before.values, at: `${o.at}/values`, order: [...o.order, (before.fields ?? []).length] }, { ...n, node: after.values, at: `${n.at}/values` }, child(path, '{}'))
        return
      case 'array':
        if (after.type !== 'array') return
        this.lower({ tight: 'CONSTRAINT_TIGHTENED', loose: 'CONSTRAINT_LOOSENED' }, 'minItems', before.minItems, after.minItems, path, at)
        this.upper({ tight: 'CONSTRAINT_TIGHTENED', loose: 'CONSTRAINT_LOOSENED' }, 'maxItems', before.maxItems, after.maxItems, path, at)
        this.compare({ ...o, node: before.items, at: `${o.at}/items`, order: [...o.order, 0] }, { ...n, node: after.items, at: `${n.at}/items` }, child(path, '[]'))
        return
      default: {
        const unknown: never = before
        return unknown
      }
    }
  }

  private typeChange(o: Side, n: Side, path: string): void {
    const before = o.node
    const after = n.node
    const at = n.at
    const changed = () => this.add('breaking', 'TYPE_CHANGED', path, at, `The type changed from ${before.type} to ${after.type}.`)
    if (before.type === 'integer' && after.type === 'number') {
      this.add('additive', 'TYPE_WIDENED', path, at, 'Whole numbers became any number.')
      this.constraints(before, after, path, at)
    } else if (PRIMITIVES.some((p) => p === before.type) && after.type === 'union') {
      const option = after.options.find((x) => x.type === before.type)
      if (option !== undefined && this.notTighter(before, option)) this.add('additive', 'TYPE_WIDENED', path, at, `It now also accepts ${after.options.filter((x) => x !== option).map((x) => x.type).join(', ')}.`)
      else changed()
    } else if (before.type === 'enum' && after.type === 'string') {
      const unconstrained = after.minLength === undefined && after.maxLength === undefined && after.pattern === undefined
      if (unconstrained && before.values.every((v) => typeof v === 'string')) this.add('additive', 'TYPE_WIDENED', path, at, 'The list of choices became free text.')
      else changed()
    } else if (before.type === 'object' && after.type === 'map') {
      this.add('additive', 'TYPE_WIDENED', path, at, 'The object now accepts other keys (a map).')
      this.fields(o, before.fields, n, after.fields ?? [], path)
    } else if (before.type === 'map' && after.type === 'object') {
      this.add('breaking', 'MAP_CLOSED', path, at, 'The map no longer accepts other keys (an object).')
      this.fields(o, before.fields ?? [], n, after.fields, path)
    } else changed()
  }
}

/** The definition without its version, for "nothing changed" (contract §3.4). */
const body = (d: Definition) => canonical({ ...d, schemaVersion: '' })

/** The suggestion for saving `next` after the app's latest definition (`null` when it has none; contract v5 §3.4). */
export function suggestVersion(current: Definition | null, next: Definition): VersionSuggestion {
  if (current === null) return { latest: null, bump: 'initial', suggested: '1.0.0', breakingChanges: [], additiveChanges: [] }
  const comparer = new Comparer()
  comparer.compare(
    { definition: current, node: current.root, at: '/root', stack: [], order: [] },
    { definition: next, node: next.root, at: '/root', stack: [], order: [] },
    '',
  )
  const breakingChanges = [...comparer.breaking, ...comparer.removed()]
  const additiveChanges = comparer.additive
  const bump = breakingChanges.length ? 'major' : additiveChanges.length ? 'minor' : body(current) !== body(next) ? 'patch' : 'none'
  const parsed = parseSemver(current.schemaVersion)
  const suggested = parsed === null ? '1.0.0' : nextVersion(parsed, bump)
  return { latest: current.schemaVersion, bump, suggested, breakingChanges, additiveChanges }
}

const RANK: Readonly<Record<Bump | 'none' | 'initial', number>> = { initial: 0, none: 0, patch: 1, minor: 2, major: 3 }

/**
 * `SCHEMA_VERSION_UNDERSTATES_CHANGE` (contract §3.4 rule 4) when `chosen` is greater than the latest version but bumps
 * less than the suggestion; `null` otherwise.
 */
export function understatement(suggestion: VersionSuggestion, chosen: string): Problem | null {
  const current = suggestion.latest === null ? null : parseSemver(suggestion.latest)
  const next = parseSemver(chosen)
  if (current === null || next === null || compareSemver(next, current) <= 0) return null
  const own = bumpBetween(current, next)
  if (RANK[own] >= RANK[suggestion.bump]) return null
  return {
    code: 'SCHEMA_VERSION_UNDERSTATES_CHANGE',
    severity: 'warning',
    message: `${chosen} is a ${own} version after ${suggestion.latest ?? ''}, but the changes call for a ${suggestion.bump} version (${suggestion.suggested}).`,
  }
}
