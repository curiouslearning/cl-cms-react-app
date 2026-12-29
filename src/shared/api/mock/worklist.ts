import type { LibraryApi } from '../CmsApi'
import { RECORDED_TYPES, type RecordedType, type RequirementRule, type WorklistItem } from '../types'
import { findLanguage, type MockDb } from './db'
import { languageManifestGames } from './gameManifests'
import { entries, intIn, MAX_LIMIT } from './library'
import { soundsOf } from './lexicon'
import type { MockRequirementLists } from './requirements'
import { collator } from './review'
import { badRequest, notFound, type MockRuntime } from './runtime'

const DEFAULT_LIMIT = 50

/** Characters as a reader counts them, as the API's length check does. */
const letters = new Intl.Segmenter('und', { granularity: 'grapheme' })

type Summary = ReturnType<typeof entries>[number]['summary']

const isRecorded = (type: string): type is RecordedType => (RECORDED_TYPES as readonly string[]).includes(type)

/** The items a rule counts, as the API's check does. */
function matching(all: readonly Summary[], rule: RequirementRule): Summary[] {
  const { tag, usedBy } = rule.filter
  return all.filter(
    (a) => a.type === rule.assetType && (tag === undefined || a.tags.includes(tag)) && (usedBy === undefined || a.usedByApps.some((app) => app.appId === usedBy)),
  )
}

/** An item against a rule, as far as the mock checks: its recording and its length. It does not count a word's stones. */
function checked(a: Summary, rule: RequirementRule) {
  const fails = (type: 'audioRequired' | 'maxTextLength', severity?: 'blocking') =>
    rule.validations.some(
      (v) => v.type === type && (severity === undefined || v.severity === severity) && (v.type === 'audioRequired' ? a.audioState === 'missing' : v.type === 'maxTextLength' && [...letters.segment(a.text)].length > v.max),
    )
  return {
    passes: !fails('audioRequired', 'blocking') && !fails('maxTextLength', 'blocking'),
    // A recording cannot make an item pass whose text is too long.
    needsRecording: fails('audioRequired') && !fails('maxTextLength', 'blocking'),
  }
}

/** What a game's rules ask for: how many more items, and which a recording helps. A rule already met needs no recording. */
function needsOf(library: readonly Summary[], rules: readonly RequirementRule[]) {
  const results = rules.map((rule) => {
    const items = matching(library, rule)
    const needed = rule.allMustPass ? Math.max(rule.minCount, items.length) : rule.minCount
    const short = Math.max(0, needed - items.filter((a) => checked(a, rule).passes).length)
    return { short, notInLibrary: Math.max(0, needed - items.length), ids: short > 0 ? items.filter((a) => checked(a, rule).needsRecording).map((a) => a.id) : [] }
  })
  return {
    short: results.reduce((sum, r) => sum + r.short, 0),
    notInLibrary: results.reduce((sum, r) => sum + r.notInLibrary, 0),
    // A phoneme's id too: a game that needs one needs the letters' unrecorded sounds that use it.
    ids: new Set(results.flatMap((r) => r.ids)),
  }
}

function unrecordedSounds(db: MockDb, letterId: string, waiting: ReadonlySet<string>): NonNullable<WorklistItem['sounds']> {
  return soundsOf(db, letterId)
    .filter((sound) => sound.audio === null)
    .map((sound) => {
      const phoneme = db.phonemes.find((p) => p.id === sound.phonemeId)
      return { id: sound.id, phoneme: { id: sound.phonemeId, label: phoneme?.label ?? '?', ipa: phoneme?.ipa ?? null }, pendingDraft: waiting.has(sound.id) }
    })
}

/**
 * Git Issue 41: the recording worklist over the mock's own data, as the API's `GET /api/languages/{code}/worklist`. The
 * mock's checks match no library item (`requirements.ts`), so a game's need is worked out here, from the rules in force.
 */
export function mockWorklist(rt: MockRuntime, lists: MockRequirementLists): LibraryApi['worklist'] {
  return (language, { type, neededBy, ...page } = {}) =>
    rt.call('signed-in', () => {
      const { db } = rt
      if (type !== undefined && !isRecorded(type)) throw badRequest(`type must be one of ${RECORDED_TYPES.join(', ')}`)
      const limit = intIn(page.limit, DEFAULT_LIMIT, 1, MAX_LIMIT, 'limit')
      const offset = intIn(page.offset, 0, 0, Number.MAX_SAFE_INTEGER, 'offset')
      if (!findLanguage(db, language)) throw notFound(`Unknown language "${language}"`)
      const on = languageManifestGames(db, language, rt.nowIso(), lists).filter((game) => game.enabled)
      if (neededBy !== undefined && neededBy !== 'any' && !on.some((game) => game.appId === neededBy)) {
        throw badRequest(`"${neededBy}" is not a game switched on in "${language}"`)
      }
      const library = entries(db, language).map((e) => e.summary)
      const needs = on.map((game) => ({ game, ...needsOf(library, lists.rules({ engineSlug: game.engine, coreSlug: game.book }) ?? []) }))
      // The items, or a letter's sounds, whose recording waits for review; a picture does not count.
      const waiting = new Set(db.mediaDrafts.filter((d) => d.field === 'audio' && d.status === 'pending').map((d) => d.soundId ?? d.assetId))
      const all = library
        .flatMap((a): WorklistItem[] => {
          if (!isRecorded(a.type) || a.audioState === 'linked') return []
          const sounds = a.type === 'grapheme' ? unrecordedSounds(db, a.id, waiting) : null
          return [
            {
              id: a.id,
              key: a.key,
              type: a.type,
              text: a.text,
              gloss: a.gloss,
              pronunciation: a.pronunciation,
              neededBy: needs
                .filter(({ ids }) => ids.has(a.id) || (sounds ?? []).some(({ phoneme }) => ids.has(phoneme.id)))
                .map(({ game: { appId, title } }) => ({ appId, title })),
              pendingDraft: sounds === null ? waiting.has(a.id) : null,
              sounds,
            },
          ]
        })
        .sort(
          (a, b) =>
            Number(b.neededBy.length > 0) - Number(a.neededBy.length > 0) ||
            RECORDED_TYPES.indexOf(a.type) - RECORDED_TYPES.indexOf(b.type) ||
            collator.compare(a.text, b.text) ||
            collator.compare(a.id, b.id),
        )
      const isNeededBy = (item: WorklistItem, appId: string) => item.neededBy.some((game) => game.appId === appId)
      const countOf = (wanted: RecordedType) => all.filter((item) => item.type === wanted).length
      const matches = all
        .filter((item) => type === undefined || item.type === type)
        .filter((item) => neededBy === undefined || (neededBy === 'any' ? item.neededBy.length > 0 : isNeededBy(item, neededBy)))
      return {
        languageCode: language,
        counts: { grapheme: countOf('grapheme'), syllable: countOf('syllable'), word: countOf('word'), sentence: countOf('sentence') },
        games: needs.map(({ game, short, notInLibrary }) => ({
          appId: game.appId,
          title: game.title,
          status: game.check?.status ?? 'no-requirements',
          message: game.check?.message ?? null,
          short,
          toRecord: all.filter((item) => isNeededBy(item, game.appId)).length,
          notInLibrary,
        })),
        items: matches.slice(offset, offset + limit),
        total: matches.length,
        limit,
        offset,
      }
    })
}
