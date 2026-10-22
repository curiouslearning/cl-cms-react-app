import type { Grapheme, ReferenceKind, Word } from '@/shared/api'

/**
 * Strict references in the content form (spec 013, US5; contract §5.1 `x-cms-ref`): which kinds a field accepts, and
 * the content language's items it offers. A reference is `{ type, id }`; the field never holds free text.
 */

const KINDS: readonly ReferenceKind[] = ['grapheme', 'word', 'sound']
const KEYWORD = 'x-cms-ref'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The known kinds of a field's `x-cms-ref`, in the canonical order; empty when the field is not a reference. */
export function refKindsOf(schema: unknown): readonly ReferenceKind[] {
  if (!isRecord(schema)) return []
  const raw = schema[KEYWORD]
  return Array.isArray(raw) ? KINDS.filter((k) => raw.includes(k)) : []
}

/** Every kind referenced anywhere in `schema`. */
export function refKindsUsedBy(schema: unknown): ReadonlySet<ReferenceKind> {
  const found = new Set<ReferenceKind>()
  const seen = new Set<object>()
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null || seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) value.forEach(walk)
    else if (isRecord(value)) {
      for (const kind of refKindsOf(value)) found.add(kind)
      Object.values(value).forEach(walk)
    }
  }
  walk(schema)
  return found
}

export interface Reference {
  readonly type: ReferenceKind
  readonly id: string
}

/** A stored value that is a reference (`{ type, id }` exactly as the authoring schema has it), else `null`. */
export function asReference(value: unknown): Reference | null {
  if (!isRecord(value)) return null
  const { type, id } = value
  const kind = KINDS.find((k) => k === type)
  return kind !== undefined && typeof id === 'string' ? { type: kind, id } : null
}

/** An item a reference field offers. */
export interface RefOption extends Reference {
  /** `c`, `cat`, `c — /k/`. */
  readonly label: string
  readonly group: 'Graphemes' | 'Words' | 'Sounds'
  /** The CMS's own address of its recording (sounds and words with audio), to play it in the CMS. */
  readonly previewUrl: string | null
}

export interface RefPreviewUrls {
  sound(graphemeId: string, soundId: string, version: string): string
  word(wordId: string, version: string): string
}

/** Every item of a language, by kind: graphemes and words by text, then one sound per grapheme sound. */
export function refOptions(graphemes: readonly Grapheme[], words: readonly Word[], urls: RefPreviewUrls): Readonly<Record<ReferenceKind, readonly RefOption[]>> {
  return {
    grapheme: graphemes.map((g) => ({ type: 'grapheme', id: g.id, label: g.text, group: 'Graphemes', previewUrl: null })),
    word: words.map((w) => ({ type: 'word', id: w.id, label: w.text, group: 'Words', previewUrl: w.hasAudio ? urls.word(w.id, w.updatedAt) : null })),
    sound: graphemes.flatMap((g) =>
      g.sounds.map((s): RefOption => ({ type: 'sound', id: s.id, label: `${g.text} — ${s.phoneme.label}`, group: 'Sounds', previewUrl: s.hasAudio ? urls.sound(g.id, s.id, g.updatedAt) : null })),
    ),
  }
}

/** The options whose label contains `typed`, ignoring case. */
export function matchRefOptions(options: readonly RefOption[], typed: string): readonly RefOption[] {
  const needle = typed.trim().toLocaleLowerCase()
  return needle ? options.filter((o) => o.label.toLocaleLowerCase().includes(needle)) : options
}
