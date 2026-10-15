import type { Grapheme, Word } from '@/shared/api'

/**
 * A word's segments while it is edited (spec 007, research R8): each is one grapheme sound, shown as its grapheme's
 * text and its phoneme's label, so "c (/k/)" and "c (/s/)" are told apart.
 */
export interface SegmentOption {
  readonly soundId: string
  readonly graphemeText: string
  readonly phonemeLabel: string
}

export function optionLabel(option: SegmentOption): string {
  return `${option.graphemeText} (${option.phonemeLabel})`
}

/** Every sound of the language's graphemes, by grapheme text then sound order. */
export function soundOptions(graphemes: readonly Grapheme[]): SegmentOption[] {
  return [...graphemes]
    .sort((a, b) => a.text.localeCompare(b.text))
    .flatMap((g) => g.sounds.map((s) => ({ soundId: s.id, graphemeText: g.text, phonemeLabel: s.phoneme.label })))
}

/** A saved word's segments, in position order. */
export function fromWord(word: Word): SegmentOption[] {
  return [...word.segments]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({ soundId: s.sound.id, graphemeText: s.sound.graphemeText, phonemeLabel: s.sound.phoneme.label }))
}

export function toSoundIds(segments: readonly SegmentOption[]): string[] {
  return segments.map((s) => s.soundId)
}

/** Grapheme texts joined by a middle dot: `c·a·t`. */
export function preview(segments: readonly Pick<SegmentOption, 'graphemeText'>[]): string {
  return segments.map((s) => s.graphemeText).join('·')
}

export function wordPreview(word: Word): string {
  return preview(fromWord(word))
}

export interface AutoFillResult {
  readonly segments: SegmentOption[]
  /** Characters no grapheme matched, in order. */
  readonly unmatched: string[]
}

const fold = (text: string) => text.toLocaleLowerCase()
const WHITESPACE = /\s/u

/**
 * Proposes segments for `text` (spec 007, US4 scenario 7): from the left, the longest grapheme text that matches
 * (ignoring case) among graphemes that have a sound, with that grapheme's first sound. Spaces are skipped; any other
 * character nothing matches is skipped and reported.
 */
export function autoFill(text: string, graphemes: readonly Grapheme[]): AutoFillResult {
  const candidates = graphemes
    .flatMap((g) => {
      const first = g.sounds[0]
      return first && g.text ? [{ text: g.text, option: { soundId: first.id, graphemeText: g.text, phonemeLabel: first.phoneme.label } }] : []
    })
    .sort((a, b) => b.text.length - a.text.length)
  const segments: SegmentOption[] = []
  const unmatched: string[] = []
  let i = 0
  while (i < text.length) {
    const at = i
    const match = candidates.find((c) => fold(text.slice(at, at + c.text.length)) === fold(c.text))
    if (match) {
      segments.push(match.option)
      i += match.text.length
      continue
    }
    const char = String.fromCodePoint(text.codePointAt(i) ?? 0)
    if (!WHITESPACE.test(char)) unmatched.push(char)
    i += char.length
  }
  return { segments, unmatched }
}

/** Whether the segments' grapheme texts, joined, spell `text` (ignoring case and spaces). */
export function spells(text: string, segments: readonly SegmentOption[]): boolean {
  const squash = (s: string) => fold(s.replace(/\s+/gu, ''))
  return squash(segments.map((s) => s.graphemeText).join('')) === squash(text)
}

/** `list` with the item at `index` moved by `delta` places; the same list when that would leave it. */
export function move<T>(list: readonly T[], index: number, delta: -1 | 1): readonly T[] {
  const target = index + delta
  const item = list[index]
  if (item === undefined || target < 0 || target >= list.length) return list
  const rest = list.filter((_, i) => i !== index)
  return [...rest.slice(0, target), item, ...rest.slice(target)]
}

export function removeAt<T>(list: readonly T[], index: number): T[] {
  return list.filter((_, i) => i !== index)
}
