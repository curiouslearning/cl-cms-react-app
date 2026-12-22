import { REFERENCE_KINDS, type AssetType, type LanguageVersionInput, type LanguageVersionResult, type MissingReference, type ReferenceKind } from '../types'
import { assetKey } from './assetKeys'
import { contentVersionMissing, liveVersions, proposalOf, targetOf, toContent, toProposal, checkedResolution, writeDraft } from './contentVersions'
import { newUuid, type AppContentRecord, type AppRecord, type MockDb } from './db'
import { badRequest, type MockRuntime } from './runtime'
import { collectReferences, type CollectedReference } from './schema/references'
import { segments } from './schema/pointer'

/**
 * A language version (Git Issue 55), as the API makes it: the source's live version for the revision is copied and each
 * library reference is filled with the target language's item of the same type whose key has the same slug (a sound:
 * the target sound of the same-key letter and phoneme). The client sends no choices, so the mock takes none.
 */

type Match = { readonly id: string } | { readonly label: string | null }

interface Keyed {
  readonly id: string
  readonly languageCode: string
}

/** The slug of `row`'s key in `language` (`cat` for `en.word.cat`), giving the row its key if it had none. */
function slugOf(db: MockDb, type: AssetType, row: Keyed, text: string): string {
  return assetKey(db, type, row.id, row.languageCode, text).slice(`${row.languageCode}.${type}.`.length)
}

/** The row of `to` whose key has `from`'s slug. */
function sameKey<R extends Keyed>(db: MockDb, type: AssetType, rows: readonly R[], text: (r: R) => string, from: R, to: string): R | undefined {
  const slug = slugOf(db, type, from, text(from))
  return rows.filter((r) => r.languageCode === to).find((r) => slugOf(db, type, r, text(r)) === slug)
}

function matchOf(db: MockDb, ref: CollectedReference, from: string, to: string): Match {
  const plain = <R extends Keyed>(type: AssetType, rows: readonly R[], text: (r: R) => string): Match => {
    const source = rows.find((r) => r.id === ref.id && r.languageCode === from)
    if (!source) return { label: null }
    const target = sameKey(db, type, rows, text, source, to)
    return target ? { id: target.id } : { label: text(source) }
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
      const letter = sound && db.graphemes.find((g) => g.id === sound.graphemeId && g.languageCode === from)
      const phoneme = sound && db.phonemes.find((p) => p.id === sound.phonemeId)
      if (!letter || !phoneme) return { label: null }
      const toLetter = sameKey(db, 'grapheme', db.graphemes, (g) => g.text, letter, to)
      const toPhoneme = sameKey(db, 'phoneme', db.phonemes, (p) => p.label, phoneme, to)
      const target = toLetter && toPhoneme && db.sounds.find((s) => s.graphemeId === toLetter.id && s.phonemeId === toPhoneme.id)
      const said = phoneme.label.startsWith('/') ? phoneme.label : `/${phoneme.label}/`
      return target ? { id: target.id } : { label: `${letter.text} ${said}` }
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
  const missing: MissingReference[] = []
  for (const ref of references) {
    const match = matchOf(db, ref, content.langCode, langCode)
    if ('id' in match) setAt(data, ref.path, { type: ref.type, id: match.id })
    else missing.push({ path: ref.path, type: ref.type, sourceId: ref.id, label: match.label })
  }
  const name = input.name?.trim() || content.name
  const dryRun = input.dryRun === true
  const result = {
    sourceContentId: content.id,
    sourceVersionId: live.id,
    langCode,
    name,
    schemaRevision: target.revision,
    schemaVersion: target.schemaVersion,
    references: references.length,
    filled: references.length - missing.length,
    missing,
    missingByType: Object.fromEntries(REFERENCE_KINDS.map((k) => [k, missing.filter((m) => m.type === k).length])) as Record<ReferenceKind, number>,
    ready: missing.length === 0,
    dryRun,
  }
  if (missing.length > 0) return { ...result, content: null }
  const request = { target, data, langCode, source: 'generated' as const, basedOnVersionId: null }
  if (dryRun) {
    checkedResolution(rt, request)
    return { ...result, content: null }
  }
  const existing = db.appContents.find((c) => c.appId === app.id && c.langCode === langCode && c.name === name)
  if (existing) {
    const draft = writeDraft(rt, existing.id, { ...request, basedOnVersionId: liveVersions(db, existing.id).get(target.revision)?.id ?? null })
    return { ...result, content: toContent(rt, app, existing, draft) }
  }
  const proposed = db.contentDrafts.find((d) => d.status === 'pending' && d.appId === app.id && d.name === name && d.langCode === langCode && !db.appContents.some((c) => c.id === d.contentId))
  const contentId = proposed?.contentId ?? newUuid(db)
  const draft = writeDraft(rt, contentId, request, { appId: app.id, name, langCode })
  return { ...result, content: toProposal(rt, app, proposalOf(db, app.id, contentId), draft) }
}
