import {
  REFERENCE_KINDS,
  type AssetType,
  type ChoiceNeeded,
  type LanguageVersionInput,
  type LanguageVersionResult,
  type MatchedReference,
  type MissingReference,
  type PendingDraft,
  type ReferenceKind,
} from '../types'
import { assetKey } from './assetKeys'
import { contentVersionMissing, liveVersions, proposalOf, targetOf, toContent, toProposal, checkedResolution, writeDraft } from './contentVersions'
import { newUuid, type AppContentRecord, type AppRecord, type MockDb } from './db'
import { badRequest, type MockRuntime } from './runtime'
import { collectReferences, type CollectedReference } from './schema/references'
import { segments } from './schema/pointer'

/**
 * A language version (Git Issue 55), as the API makes it: the source's live version for the revision is copied and each
 * library reference is filled with the target language's item of the same type whose key has the same slug (a sound:
 * the target sound of the same-key letter and phoneme, both of the right language). A key with a collision suffix
 * (`-2`, `-3`, …) on either side, or a slug several target items share, is not matched: it needs a choice among the
 * candidates. Deleted items are gone from the mock, so they never match (the API skips retired ones). A caller's choice
 * (Git Issue 170) comes before the match and is taken as given: a wrong one is refused with the filled document (422).
 */

type Match =
  | { readonly id: string; readonly label: string | null; readonly targetLabel: string | null; readonly chosen: boolean }
  | { readonly missing: true; readonly label: string | null }
  | { readonly choose: true; readonly label: string; readonly candidates: readonly { readonly id: string; readonly label: string }[] }

interface Keyed {
  readonly id: string
  readonly languageCode: string
}

/** A collision suffix: `-2`, `-3`, … */
const SUFFIX = /-(?:[2-9]|[1-9]\d+)$/

/** The slug of `row`'s key (`cat` for `en.word.cat`), giving the row its key if it had none. */
function slugOf(db: MockDb, type: AssetType, row: Keyed, text: string): string {
  return assetKey(db, type, row.id, row.languageCode, text).slice(`${row.languageCode}.${type}.`.length)
}

/** The source row, its target candidates (same type, same slug without its suffix, by key) and the one taken by itself. */
/** A phoneme's label without the slashes it may be written between. */
const bare = (label: string): string => label.replace(/^\/+|\/+$/g, '')

function lookup<R extends Keyed>(db: MockDb, type: AssetType, rows: readonly R[], text: (r: R) => string, id: string, from: string, to: string): { from?: R; candidates: R[]; to?: R } {
  const source = rows.find((r) => r.id === id && r.languageCode === from)
  if (!source) return { candidates: [] }
  const slug = slugOf(db, type, source, text(source))
  const base = slug.replace(SUFFIX, '')
  const keyed = rows
    .filter((r) => r.languageCode === to)
    .map((r) => ({ r, s: slugOf(db, type, r, text(r)) }))
    .filter((x) => x.s.replace(SUFFIX, '') === base)
    .sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0))
  const [only] = keyed
  const taken = !SUFFIX.test(slug) && keyed.length === 1 && only?.s === slug ? only.r : undefined
  return taken ? { from: source, candidates: keyed.map((x) => x.r), to: taken } : { from: source, candidates: keyed.map((x) => x.r) }
}

const said = (letter: { readonly text: string }, phoneme: { readonly label: string }): string => `${letter.text} /${bare(phoneme.label)}/`

/** The text of `language`'s item `id` of `type`; `null` when its library has no such item. */
function textIn(db: MockDb, type: ReferenceKind, id: string, language: string): string | null {
  const own = <R extends Keyed>(rows: readonly R[], rowId: string | undefined) => rows.find((r) => r.id === rowId && r.languageCode === language)
  switch (type) {
    case 'grapheme':
      return own(db.graphemes, id)?.text ?? null
    case 'word':
      return own(db.words, id)?.text ?? null
    case 'syllable':
      return own(db.syllables, id)?.text ?? null
    case 'sentence':
      return own(db.sentences, id)?.text ?? null
    case 'sound': {
      const sound = db.sounds.find((s) => s.id === id)
      const letter = own(db.graphemes, sound?.graphemeId)
      const phoneme = own(db.phonemes, sound?.phonemeId)
      return letter && phoneme ? said(letter, phoneme) : null
    }
    default: {
      const unknown: never = type
      return unknown
    }
  }
}

function matchOf(db: MockDb, ref: CollectedReference, from: string, to: string): Match {
  const plain = <R extends Keyed>(type: AssetType, rows: readonly R[], text: (r: R) => string): Match => {
    const { from: source, candidates, to: target } = lookup(db, type, rows, text, ref.id, from, to)
    if (!source) return { missing: true, label: null }
    if (target) return { id: target.id, label: text(source), targetLabel: text(target), chosen: false }
    if (candidates.length === 0) return { missing: true, label: text(source) }
    return { choose: true, label: text(source), candidates: candidates.map((c) => ({ id: c.id, label: text(c) })) }
  }
  switch (ref.type) {
    case 'grapheme':
      return plain('grapheme', db.graphemes, (g) => g.text)
    case 'word':
      return plain('word', db.words, (w) => w.text)
    case 'syllable':
      return plain('syllable', db.syllables, (s) => s.text)
    case 'sentence':
      return plain('sentence', db.sentences, (s) => s.text)
    case 'sound': {
      const sound = db.sounds.find((s) => s.id === ref.id)
      const letter = sound ? lookup(db, 'grapheme', db.graphemes, (g) => g.text, sound.graphemeId, from, to) : undefined
      const phoneme = sound ? lookup(db, 'phoneme', db.phonemes, (p) => p.label, sound.phonemeId, from, to) : undefined
      if (!letter?.from || !phoneme?.from) return { missing: true, label: null }
      const label = said(letter.from, phoneme.from)
      const labelOf = (s: { graphemeId: string; phonemeId: string }) => {
        const l = db.graphemes.find((g) => g.id === s.graphemeId)
        const p = db.phonemes.find((x) => x.id === s.phonemeId)
        return l && p ? said(l, p) : ''
      }
      const toLetter = letter.to
      const toPhoneme = phoneme.to
      if (toLetter && toPhoneme) {
        const target = db.sounds.find((s) => s.graphemeId === toLetter.id && s.phonemeId === toPhoneme.id)
        return target ? { id: target.id, label, targetLabel: labelOf(target), chosen: false } : { missing: true, label }
      }
      const letters = letter.candidates.map((l) => l.id)
      const phonemes = phoneme.candidates.map((p) => p.id)
      const candidates = db.sounds
        .filter((s) => letters.includes(s.graphemeId) && phonemes.includes(s.phonemeId))
        .sort((a, b) => letters.indexOf(a.graphemeId) - letters.indexOf(b.graphemeId) || phonemes.indexOf(a.phonemeId) - phonemes.indexOf(b.phonemeId))
      if (candidates.length === 0) return { missing: true, label }
      return { choose: true, label, candidates: candidates.map((s) => ({ id: s.id, label: labelOf(s) })) }
    }
    default: {
      const unknown: never = ref.type
      return unknown
    }
  }
}

/** Sets the value at `path` (a pointer `collectReferences` gave, so it exists) in `doc`. */
function setAt(doc: unknown, path: string, value: unknown): void {
  const keys = segments(path)
  const last = keys.pop()
  let parent: unknown = doc
  for (const key of keys) parent = typeof parent === 'object' && parent !== null ? Reflect.get(parent, key) : undefined
  if (last !== undefined && typeof parent === 'object' && parent !== null) Reflect.set(parent, last, value)
}

export function createLanguageVersion(rt: MockRuntime, app: AppRecord, content: AppContentRecord, langCode: string, input: LanguageVersionInput): LanguageVersionResult {
  const db = rt.db
  if (langCode === content.langCode) throw badRequest('The target language must differ from the source document’s language')
  if (app.activeRevision === null) throw contentVersionMissing(input.schemaRevision ?? 0)
  const target = targetOf(db, app, input.schemaRevision)
  const live = liveVersions(db, content.id).get(target.revision)
  if (!live) throw contentVersionMissing(target.revision)
  const references = collectReferences(target.definition, live.data)
  const data = structuredClone(live.data)
  const matched: MatchedReference[] = []
  const missing: MissingReference[] = []
  const needsChoice: ChoiceNeeded[] = []
  const choices = new Map(input.choices?.map((c) => [`${c.type}:${c.sourceId}`, c.targetId]))
  for (const ref of references) {
    const choice = choices.get(`${ref.type}:${ref.id}`)
    const match: Match =
      choice === undefined
        ? matchOf(db, ref, content.langCode, langCode)
        : { id: choice, label: textIn(db, ref.type, ref.id, content.langCode), targetLabel: textIn(db, ref.type, choice, langCode), chosen: true }
    const at = { path: ref.path, type: ref.type, sourceId: ref.id }
    if ('id' in match) {
      setAt(data, ref.path, { type: ref.type, id: match.id })
      matched.push({ ...at, targetId: match.id, label: match.label, targetLabel: match.targetLabel, chosen: match.chosen })
    } else if ('choose' in match) needsChoice.push({ ...at, label: match.label, candidates: match.candidates })
    else missing.push({ ...at, label: match.label })
  }
  const name = input.name?.trim() || content.name
  const dryRun = input.dryRun === true
  // The target: the language's document of that name, else its pending proposed document of that name; its draft
  // waiting for review for the revision is named, as creating supersedes it.
  const existing = db.appContents.find((c) => c.appId === app.id && c.langCode === langCode && c.name === name)
  const proposed = existing
    ? undefined
    : db.contentDrafts.find((d) => d.status === 'pending' && d.appId === app.id && d.name === name && d.langCode === langCode && !db.appContents.some((c) => c.id === d.contentId))
  const targetId = existing?.id ?? proposed?.contentId
  const waiting = db.contentDrafts.find((d) => d.contentId === targetId && d.schemaRevision === target.revision && d.status === 'pending')
  const pendingDraft: PendingDraft | null = waiting ? { id: waiting.id, createdBy: waiting.createdBy, createdAt: waiting.createdAt, source: waiting.source } : null
  const result = {
    sourceContentId: content.id,
    sourceVersionId: live.id,
    langCode,
    name,
    schemaRevision: target.revision,
    schemaVersion: target.schemaVersion,
    references: references.length,
    filled: matched.length,
    matched,
    missing,
    missingByType: Object.fromEntries(REFERENCE_KINDS.map((k) => [k, missing.filter((m) => m.type === k).length])) as Record<ReferenceKind, number>,
    needsChoice,
    ready: missing.length === 0 && needsChoice.length === 0,
    dryRun,
    pendingDraft,
    supersededDraftId: null,
  }
  if (!result.ready) return { ...result, content: null }
  const request = { target, data, langCode, source: 'generated' as const, basedOnVersionId: null }
  if (dryRun) {
    checkedResolution(rt, request)
    return { ...result, content: null }
  }
  const stored = { ...result, supersededDraftId: pendingDraft?.id ?? null }
  if (existing) {
    const draft = writeDraft(rt, existing.id, { ...request, basedOnVersionId: liveVersions(db, existing.id).get(target.revision)?.id ?? null })
    return { ...stored, content: toContent(rt, app, existing, draft) }
  }
  const contentId = proposed?.contentId ?? newUuid(db)
  const draft = writeDraft(rt, contentId, request, { appId: app.id, name, langCode })
  return { ...stored, content: toProposal(rt, app, proposalOf(db, app.id, contentId), draft) }
}
