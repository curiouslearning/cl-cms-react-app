/**
 * JSON Pointers into a definition document (RFC 6901), the form of a problem's `at` (contract §3.2): the root node is
 * `/root`, a field's node `/root/fields/2/node`, array items `…/items`, map values `…/values`, a named definition
 * `/definitions/<name>`. Every builder row is addressed by such a pointer (research R5).
 */

export const ROOT = '/root'

export function escapeSegment(segment: string): string {
  return segment.replaceAll('~', '~0').replaceAll('/', '~1')
}

export function unescapeSegment(segment: string): string {
  return segment.replaceAll('~1', '/').replaceAll('~0', '~')
}

/** The segments of a pointer, unescaped (`''` → none). */
export function segmentsOf(pointer: string): string[] {
  return pointer === '' ? [] : pointer.slice(1).split('/').map(unescapeSegment)
}

export function pointerOf(segments: readonly (string | number)[]): string {
  return segments.map((s) => `/${escapeSegment(String(s))}`).join('')
}

export const definitionPointer = (name: string) => pointerOf(['definitions', name])
/** The node of field `index` of the node at `container`. */
export const fieldPointer = (container: string, index: number) => `${container}/fields/${String(index)}/node`

/** Whether `prefix` is `pointer` or one of its ancestors (segment-wise, so `/root/fields/1` is not under `/root/fields/10`). */
export function isWithin(pointer: string, prefix: string): boolean {
  return pointer === prefix || pointer.startsWith(`${prefix}/`)
}

/**
 * Where a field node pointer's field sits: its container (the node owning the field list) and its index; `null` when
 * the pointer is not a field's node.
 */
export function fieldLocation(pointer: string): { readonly container: string; readonly index: number } | null {
  const match = /^(.*)\/fields\/(\d+)\/node$/.exec(pointer)
  if (!match) return null
  const [, container = '', index = '0'] = match
  return { container, index: Number(index) }
}
