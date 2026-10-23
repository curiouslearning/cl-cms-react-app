import type { ValidationIssue } from '@/shared/api'

import { issueText } from './referenceIssues'

/**
 * Problems with a document shown on the form fields they are about (spec 008, research R16). Pure: the editor turns
 * the trees into rjsf `extraErrors`.
 */

/** Errors keyed by path segment, `__errors` holding a field's own messages (rjsf's `ErrorSchema` shape). */
export interface ErrorTree {
  __errors?: string[]
  [segment: string]: ErrorTree | string[] | undefined
}

/** A JSON Pointer (RFC 6901) as unescaped segments; `''` and `/` are the whole document. */
export function parsePointer(pointer: string): string[] {
  if (pointer === '' || pointer === '/') return []
  return pointer
    .replace(/^\//, '')
    .split('/')
    .map((s) => s.replaceAll('~1', '/').replaceAll('~0', '~'))
}

const REQUIRED = /^must have required property '(.+)'$/

function child(value: unknown, segment: string): { found: boolean; value: unknown } {
  if (Array.isArray(value)) {
    const index = /^(0|[1-9]\d*)$/.test(segment) ? Number(segment) : -1
    return index >= 0 && index < value.length ? { found: true, value: value[index] } : { found: false, value: undefined }
  }
  if (typeof value === 'object' && value !== null && Object.hasOwn(value, segment)) {
    return { found: true, value: Reflect.get(value, segment) }
  }
  return { found: false, value: undefined }
}

/**
 * Where in `document` a problem is shown, or `null` when its path leads nowhere (it is then only listed). A missing
 * required property is shown on that property's field.
 */
export function issueLocation(issue: ValidationIssue, document: unknown): string[] | null {
  const segments = parsePointer(issue.path)
  let value = document
  for (const segment of segments) {
    const next = child(value, segment)
    if (!next.found) return null
    value = next.value
  }
  const missing = REQUIRED.exec(issue.message)?.[1]
  return missing !== undefined && typeof value === 'object' && value !== null && !Array.isArray(value)
    ? [...segments, missing]
    : segments
}

function getTree(tree: ErrorTree, segment: string): ErrorTree {
  const existing = tree[segment]
  if (existing !== undefined && !Array.isArray(existing)) return existing
  const created: ErrorTree = {}
  tree[segment] = created
  return created
}

/** Adds `message` at `segments` (`[]` = the tree's own field). */
export function addError(tree: ErrorTree, segments: readonly string[], message: string): void {
  let node = tree
  for (const segment of segments) node = getTree(node, segment)
  node.__errors = [...(node.__errors ?? []), message]
}

/** How many messages a tree holds. */
export function countErrors(tree: ErrorTree | undefined): number {
  if (!tree) return 0
  let n = 0
  for (const [key, value] of Object.entries(tree)) {
    if (key === '__errors') n += Array.isArray(value) ? value.length : 0
    else if (value && !Array.isArray(value)) n += countErrors(value)
  }
  return n
}

/** Problems of a top-level list: its own, and per item index re-rooted at the item. */
export interface CollectionIssues {
  readonly own: string[]
  readonly items: Map<number, ErrorTree>
}

export interface RoutedIssues {
  /** For the root form (the document without its collections). */
  readonly root: ErrorTree
  readonly collections: Map<string, CollectionIssues>
}

/** Sends each problem that resolves in `document` to the form that shows it: the root form, or a collection item. */
export function routeIssues(issues: readonly ValidationIssue[], document: unknown, collectionKeys: readonly string[]): RoutedIssues {
  const root: ErrorTree = {}
  const collections = new Map<string, CollectionIssues>()
  for (const issue of issues) {
    const at = issueLocation(issue, document)
    if (at === null) continue
    const [first, second, ...rest] = at
    if (first === undefined || !collectionKeys.includes(first)) {
      addError(root, at, issueText(issue))
      continue
    }
    let collection = collections.get(first)
    if (!collection) {
      collection = { own: [], items: new Map() }
      collections.set(first, collection)
    }
    if (second === undefined) {
      collection.own.push(issueText(issue))
      continue
    }
    const index = Number(second)
    let item = collection.items.get(index)
    if (!item) {
      item = {}
      collection.items.set(index, item)
    }
    addError(item, rest, issueText(issue))
  }
  return { root, collections }
}
