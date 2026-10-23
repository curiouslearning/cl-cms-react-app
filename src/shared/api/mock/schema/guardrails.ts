import type { Definition, DefinitionNode, JsonObject, Problem } from '../../types'
import { child } from './pointer'

/**
 * Depth guardrails (contract §3.1): the root is depth 1; an object, map or array adds a level; a `ref` adds nothing and
 * is measured where it is used; references, unions and primitives are leaves; inside `raw`, structural subschemas
 * count and `anyOf`/`oneOf`/`allOf`/`$ref` are followed. Problems come in pre-order: a node's own (`NESTING_DEEP` first),
 * then its children's.
 */

export const DEPTH_WARNING = 4
export const DEPTH_LIMIT = 8

export interface Guardrails {
  readonly errors: Problem[]
  readonly warnings: Problem[]
  /** Definitions reached from the root (through refs and raw `$ref`s). */
  readonly used: Set<string>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const LOCAL_REF = /^#\/\$defs\/([^/]+)$/

/** The definition name of a raw `$ref`, when it is local. */
export function localRef(value: unknown): string | null {
  return typeof value === 'string' ? (LOCAL_REF.exec(value)?.[1] ?? null) : null
}

class Walker {
  readonly errors: Problem[] = []
  readonly warnings: Problem[] = []
  readonly used = new Set<string>()

  private readonly definition: Definition

  constructor(definition: Definition) {
    this.definition = definition
  }

  /** The node a `ref` (chain) ends at, or `null` (unknown or cyclic). */
  private target(node: DefinitionNode, seen: readonly string[] = []): DefinitionNode | null {
    if (node.type !== 'ref') return node
    if (seen.includes(node.definition)) return null
    const next = this.definition.definitions[node.definition]
    return next === undefined ? null : this.target(next, [...seen, node.definition])
  }

  private isObjectList(items: DefinitionNode): boolean {
    const target = this.target(items)
    return target?.type === 'object' || target?.type === 'map'
  }

  private level(depth: number, path: string, at: string): void {
    if (depth >= DEPTH_WARNING) {
      this.warnings.push({
        code: 'NESTING_DEEP',
        severity: 'warning',
        message: `Nested ${String(depth)} levels deep: forms this deep are hard to fill in (warning from ${String(DEPTH_WARNING)}).`,
        path,
        at,
        depth,
      })
    }
    if (depth > DEPTH_LIMIT) {
      this.errors.push({
        code: 'DEPTH_EXCEEDED',
        severity: 'error',
        message: `Nested ${String(depth)} levels deep: at most ${String(DEPTH_LIMIT)} levels are allowed.`,
        path,
        at,
        depth,
      })
    }
  }

  /** Walks the named definition where it is used, unless that closes a cycle (`DEFINITION_CYCLE` at the use). */
  private follow(name: string, path: string, at: string, stack: readonly string[], walk: (node: DefinitionNode, at: string, stack: readonly string[]) => void): void {
    const node = this.definition.definitions[name]
    if (node === undefined) return // DEFINITION_UNKNOWN is a check
    if (stack.includes(name)) {
      this.errors.push({
        code: 'DEFINITION_CYCLE',
        severity: 'error',
        message: `The definition "${name}" uses itself (${[...stack.slice(stack.indexOf(name)), name].join(' → ')}): its depth would be unbounded.`,
        path,
        at,
      })
      return
    }
    this.used.add(name)
    walk(node, `/definitions/${name}`, [...stack, name])
  }

  node(node: DefinitionNode, parentDepth: number, path: string, at: string, inList: boolean, stack: readonly string[]): void {
    switch (node.type) {
      case 'ref':
        this.follow(node.definition, path, at, stack, (target, targetAt, next) => this.node(target, parentDepth, path, targetAt, inList, next))
        return
      case 'object':
      case 'map': {
        const depth = parentDepth + 1
        this.level(depth, path, at)
        const fields = node.type === 'object' ? node.fields : (node.fields ?? [])
        fields.forEach((field, i) => this.node(field.node, depth, child(path, field.key), `${at}/fields/${String(i)}/node`, inList, stack))
        if (node.type === 'map') this.node(node.values, depth, child(path, '{}'), `${at}/values`, inList, stack)
        return
      }
      case 'array': {
        const depth = parentDepth + 1
        this.level(depth, path, at)
        const objectList = this.isObjectList(node.items)
        if (objectList && inList) {
          this.warnings.push({
            code: 'NESTED_OBJECT_LISTS',
            severity: 'strong-warning',
            message: 'A list of objects inside another list of objects: the content form renders it slowly. Consider flattening it.',
            path,
            at,
            depth,
          })
        }
        this.node(node.items, depth, child(path, '[]'), `${at}/items`, inList || objectList, stack)
        return
      }
      case 'raw':
        this.raw(node.schema, parentDepth, path, `${at}/schema`, stack)
        return
      case 'string':
      case 'integer':
      case 'number':
      case 'boolean':
      case 'enum':
      case 'union':
      case 'reference':
        return
      default: {
        const unknown: never = node
        return unknown
      }
    }
  }

  /** A raw subschema, structurally (contract §3.1). */
  private raw(schema: unknown, parentDepth: number, path: string, at: string, stack: readonly string[]): void {
    if (!isRecord(schema)) return
    const name = localRef(schema['$ref'])
    if (name !== null) {
      this.follow(name, path, at, stack, (target, targetAt, next) => this.node(target, parentDepth, path, targetAt, false, next))
    }
    for (const combinator of ['anyOf', 'oneOf', 'allOf']) {
      const branches = schema[combinator]
      if (Array.isArray(branches)) branches.forEach((b: unknown, i) => this.raw(b, parentDepth, path, `${at}/${combinator}/${String(i)}`, stack))
    }
    const container =
      schema['type'] === 'object' ||
      schema['type'] === 'array' ||
      isRecord(schema['properties']) ||
      'items' in schema ||
      'prefixItems' in schema ||
      isRecord(schema['patternProperties']) ||
      isRecord(schema['additionalProperties'])
    if (!container) return
    const depth = parentDepth + 1
    this.level(depth, path, at)
    const properties = schema['properties']
    if (isRecord(properties)) for (const [key, sub] of Object.entries(properties)) this.raw(sub, depth, child(path, key), `${at}/properties/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`, stack)
    if (isRecord(schema['items'])) this.raw(schema['items'], depth, child(path, '[]'), `${at}/items`, stack)
    const prefix = schema['prefixItems']
    if (Array.isArray(prefix)) prefix.forEach((p: unknown, i) => this.raw(p, depth, child(path, '[]'), `${at}/prefixItems/${String(i)}`, stack))
    const patterns = schema['patternProperties']
    if (isRecord(patterns)) for (const [key, sub] of Object.entries(patterns)) this.raw(sub, depth, child(path, '{}'), `${at}/patternProperties/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`, stack)
    if (isRecord(schema['additionalProperties'])) this.raw(schema['additionalProperties'], depth, child(path, '{}'), `${at}/additionalProperties`, stack)
  }
}

/** The depth problems and cycles of a definition, from its root, and the definitions it uses. */
export function guardrails(definition: Definition): Guardrails {
  const walker = new Walker(definition)
  walker.node(definition.root, 0, '', '/root', false, [])
  return { errors: walker.errors, warnings: walker.warnings, used: walker.used }
}

/** Every local `$ref` name inside a raw fragment. */
export function rawRefs(schema: JsonObject): string[] {
  const found: string[] = []
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk)
    else if (isRecord(value)) {
      const name = localRef(value['$ref'])
      if (name !== null) found.push(name)
      Object.values(value).forEach(walk)
    }
  }
  walk(schema)
  return found
}
