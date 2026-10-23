/** JSON Pointer helpers (RFC 6901) for problem locations (contract v4 §3.2). */

/** One key as a pointer segment: `~` → `~0`, `/` → `~1`. */
export function escapeKey(key: string): string {
  return key.replaceAll('~', '~0').replaceAll('/', '~1')
}

/** `base` plus one segment (a key, an index, or a template marker such as `[]` and `{}`). */
export function child(base: string, segment: string | number): string {
  return `${base}/${typeof segment === 'number' ? String(segment) : escapeKey(segment)}`
}

/** The segments of a pointer, unescaped; `""` is the whole document. */
export function segments(pointer: string): string[] {
  if (pointer === '') return []
  return pointer
    .slice(1)
    .split('/')
    .map((s) => s.replaceAll('~1', '/').replaceAll('~0', '~'))
}
