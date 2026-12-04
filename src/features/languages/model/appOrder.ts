/** Spec 024 (US4): reordering a language's apps. Pure. */

/**
 * `keys` with the key at `from` moved to `to` (both clamped to the list); the same array content when nothing moves.
 * Move up is `to = from - 1`, Move down `from + 1`; a drop puts the dragged app where the row it was dropped on was.
 */
export function moveKey(keys: readonly string[], from: number, to: number): string[] {
  const next = [...keys]
  if (from < 0 || from >= keys.length) return next
  const target = Math.min(Math.max(to, 0), keys.length - 1)
  const [moved] = next.splice(from, 1)
  if (moved === undefined) return [...keys]
  next.splice(target, 0, moved)
  return next
}

/** Whether two orders are the same (nothing to save). */
export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((key, i) => key === b[i])
}
