import { REFERENCE_KINDS, type Grapheme, type ReferenceKind, type Word } from '@/shared/api'

import { NO_PHRASES, refOptions, type Phrases, type Reference, type RefOption } from './cmsRefs'

/**
 * The CMS pickers' model (spec 009, contract v3 §5; data-model.md): which fields pick from the CMS, and the options a
 * language's graphemes and words give them. Pure TypeScript: the editor loads the lists and renders the pickers.
 */

/** Where a string's value can be picked from (`x-cms-source`). */
export type CmsSource = 'grapheme' | 'word' | 'audio'

/** In this order: options are grouped by source, graphemes first. */
const SOURCES: readonly CmsSource[] = ['grapheme', 'word', 'audio']

const KEYWORD = 'x-cms-source'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * The known sources of a field's schema (`x-cms-source` as a string or an array), deduplicated, in the order
 * grapheme, word, audio. Unknown values are ignored (contract §5): a field without a known one stays plain text.
 */
export function cmsSourcesOf(schema: unknown): readonly CmsSource[] {
  if (!isRecord(schema)) return []
  const raw = schema[KEYWORD]
  const values: readonly unknown[] = Array.isArray(raw) ? raw : [raw]
  return SOURCES.filter((source) => values.includes(source))
}

/** Every known source used anywhere in `schema` (walked once; shared and cyclic objects are visited once). */
export function sourcesUsedBy(schema: unknown): ReadonlySet<CmsSource> {
  const found = new Set<CmsSource>()
  const seen = new Set<object>()
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null || seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) {
      value.forEach(walk)
      return
    }
    if (isRecord(value)) {
      for (const source of cmsSourcesOf(value)) found.add(source)
      Object.values(value).forEach(walk)
    }
  }
  walk(schema)
  return found
}

/** A value the CMS offers for a field. */
export interface PickerOption {
  /** What is written to the document: a text, or a recording's public link. */
  readonly value: string
  /** What the list shows: `a`, `cat`, `a — /a/`. */
  readonly label: string
  readonly group: string
  /** Audio options only: the CMS's own address of the recording, to play it in the CMS (research R5). */
  readonly previewUrl: string | null
}

/** The CMS's own addresses of recordings (`api.graphemes.soundAudioUrl`, `api.words.audioUrl`, and the syllables' and sentences'). */
export interface PreviewUrls {
  sound(graphemeId: string, soundId: string, version: string): string
  word(wordId: string, version: string): string
  syllable(syllableId: string, version: string): string
  sentence(sentenceId: string, version: string): string
}

/** A language's options, built once per combination of sources (research R2). */
export interface CmsCatalog {
  /** The options for `sources`: the same array for the same sources, whatever their order. */
  options(sources: readonly CmsSource[]): readonly PickerOption[]
  /** The option whose value is exactly `value` (the first, when a text is in two groups). */
  find(sources: readonly CmsSource[], value: string): PickerOption | undefined
  /** Spec 013: the items a reference field of these kinds offers, grouped by kind (same array for the same kinds). */
  references(kinds: readonly ReferenceKind[]): readonly RefOption[]
  /** The item a stored reference names, when the language has it. */
  findReference(reference: Reference): RefOption | undefined
}

const text = (group: string) => (item: { readonly text: string }): PickerOption => ({
  value: item.text,
  label: item.text,
  group,
  previewUrl: null,
})

/** The options of one source, in the API's order (by text). */
function sourceOptions(source: CmsSource, graphemes: readonly Grapheme[], words: readonly Word[], urls: PreviewUrls): PickerOption[] {
  switch (source) {
    case 'grapheme':
      return graphemes.map(text('Graphemes'))
    case 'word':
      return words.map(text('Words'))
    case 'audio':
      return [
        ...graphemes.flatMap((g) =>
          g.sounds.flatMap((s) =>
            s.publicAudioUrl === null
              ? []
              : [
                  {
                    value: s.publicAudioUrl,
                    label: `${g.text} — ${s.phoneme.label}`,
                    group: 'Grapheme sounds',
                    previewUrl: urls.sound(g.id, s.id, g.updatedAt),
                  },
                ],
          ),
        ),
        ...words.flatMap((w) =>
          w.publicAudioUrl === null
            ? []
            : [{ value: w.publicAudioUrl, label: w.text, group: 'Words', previewUrl: urls.word(w.id, w.updatedAt) }],
        ),
      ]
    default: {
      const unknown: never = source
      return unknown
    }
  }
}

/**
 * The options of a language's graphemes and words (and, for reference fields, its syllables and sentences). Nothing is
 * built until a field asks, then once per source set.
 */
export function buildCatalog(graphemes: readonly Grapheme[], words: readonly Word[], urls: PreviewUrls, phrases: Phrases = NO_PHRASES): CmsCatalog {
  const built = new Map<string, { readonly options: readonly PickerOption[]; readonly byValue: ReadonlyMap<string, PickerOption> }>()
  const entry = (sources: readonly CmsSource[]) => {
    const ordered = SOURCES.filter((s) => sources.includes(s))
    const key = ordered.join('+')
    let found = built.get(key)
    if (!found) {
      const options = ordered.flatMap((s) => sourceOptions(s, graphemes, words, urls))
      const byValue = new Map<string, PickerOption>()
      for (const option of options) if (!byValue.has(option.value)) byValue.set(option.value, option)
      found = { options, byValue }
      built.set(key, found)
    }
    return found
  }
  // References (spec 013): built once per language, then once per combination of kinds.
  let byKind: Readonly<Record<ReferenceKind, readonly RefOption[]>> | null = null
  const kinds = () => (byKind ??= refOptions(graphemes, words, urls, phrases))
  const combos = new Map<string, readonly RefOption[]>()
  return {
    options: (sources) => entry(sources).options,
    find: (sources, value) => entry(sources).byValue.get(value),
    references: (wanted) => {
      const ordered = REF_KINDS.filter((k) => wanted.includes(k))
      const key = ordered.join('+')
      let found = combos.get(key)
      if (!found) {
        found = ordered.flatMap((k) => kinds()[k])
        combos.set(key, found)
      }
      return found
    },
    findReference: (reference) => kinds()[reference.type].find((o) => o.id === reference.id),
  }
}

const REF_KINDS: readonly ReferenceKind[] = REFERENCE_KINDS

/**
 * The options whose **label** contains `typed` (ignoring case); all of them for an empty text. The list narrows on what
 * it shows: an audio option's value is a public link full of hex ids and path words, so matching it would keep nearly
 * every option (QA round 1). A grapheme's or word's label is its value.
 */
export function matchOptions(options: readonly PickerOption[], typed: string): readonly PickerOption[] {
  const needle = typed.trim().toLocaleLowerCase()
  if (!needle) return options
  return options.filter((o) => o.label.toLocaleLowerCase().includes(needle))
}
