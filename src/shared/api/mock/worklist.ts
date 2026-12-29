import type { LibraryApi } from '../CmsApi'
import { RECORDED_TYPES, type RecordedType, type RequirementRule, type WorklistItem } from '../types'
import { findLanguage, type MockDb } from './db'
import { languageManifestGames } from './gameManifests'
import { entries } from './library'
import { soundsOf } from './lexicon'
import type { MockRequirementLists } from './requirements'
import { badRequest, notFound, type MockRuntime } from './runtime'

const DEFAULT_LIMIT = 50

type Summary = ReturnType<typeof entries>[number]['summary']

const isRecorded = (type: string): type is RecordedType => (RECORDED_TYPES as readonly string[]).includes(type)

/** The items a rule counts, as the API's check does. */
function matching(all: readonly Summary[], rule: RequirementRule): Summary[] {
  const { tag, usedBy } = rule.filter
  return all.filter(
    (a) => a.type === rule.assetType && (tag === undefined || a.tags.includes(tag)) && (usedBy === undefined || a.usedByApps.some((app) => app.appId === usedBy)),
  )
}

function unrecordedSounds(db: MockDb, letterId: string): NonNullable<WorklistItem['sounds']> {
  return soundsOf(db, letterId)
    .filter((sound) => sound.audio === null)
    .map((sound) => {
      const phoneme = db.phonemes.find((p) => p.id === sound.phonemeId)
      return { id: sound.id, phoneme: { id: sound.phonemeId, label: phoneme?.label ?? '?', ipa: phoneme?.ipa ?? null } }
    })
}

/**
 * Git Issue 41: the recording worklist over the mock's own data, as the API's `GET /api/languages/{code}/worklist`. The
 * mock's checks match no library item (`requirements.ts`), so a game's need is worked out here, from the rules in force.
 */
export function mockWorklist(rt: MockRuntime, lists: MockRequirementLists): LibraryApi['worklist'] {
  return (language, { type, neededBy, limit = DEFAULT_LIMIT, offset = 0 } = {}) =>
    rt.call('signed-in', () => {
      const { db } = rt
      if (!findLanguage(db, language)) throw notFound(`Unknown language "${language}"`)
      const on = languageManifestGames(db, language, rt.nowIso(), lists).filter((game) => game.enabled)
      if (neededBy !== undefined && neededBy !== 'any' && !on.some((game) => game.appId === neededBy)) {
        throw badRequest(`"${neededBy}" is not a game switched on in "${language}"`)
      }
      const library = entries(db, language).map((e) => e.summary)
      const needs = on.map((game) => {
        const rules = lists.rules({ engineSlug: game.engine, coreSlug: game.book }) ?? []
        const failing = rules
          .filter((rule) => rule.validations.some((v) => v.type === 'audioRequired'))
          .flatMap((rule) => matching(library, rule).filter((a) => a.audioState === 'missing'))
        return {
          game,
          // A phoneme's id too: a game that needs one needs the letters' unrecorded sounds that use it.
          ids: new Set(failing.map((a) => a.id)),
          notInLibrary: rules.reduce((sum, rule) => sum + Math.max(0, rule.minCount - matching(library, rule).length), 0),
        }
      })
      const all = library
        .flatMap((a): WorklistItem[] => {
          if (!isRecorded(a.type) || a.audioState === 'linked') return []
          const sounds = a.type === 'grapheme' ? unrecordedSounds(db, a.id) : null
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
              pendingMediaDrafts: a.pendingMediaDrafts,
              sounds,
            },
          ]
        })
        .sort(
          (a, b) =>
            Number(b.neededBy.length > 0) - Number(a.neededBy.length > 0) ||
            RECORDED_TYPES.indexOf(a.type) - RECORDED_TYPES.indexOf(b.type) ||
            a.text.localeCompare(b.text) ||
            a.id.localeCompare(b.id),
        )
      const isNeededBy = (item: WorklistItem, appId: string) => item.neededBy.some((game) => game.appId === appId)
      const countOf = (wanted: RecordedType) => all.filter((item) => item.type === wanted).length
      const matches = all
        .filter((item) => type === undefined || item.type === type)
        .filter((item) => neededBy === undefined || (neededBy === 'any' ? item.neededBy.length > 0 : isNeededBy(item, neededBy)))
      return {
        languageCode: language,
        counts: { grapheme: countOf('grapheme'), syllable: countOf('syllable'), word: countOf('word'), sentence: countOf('sentence') },
        games: needs.map(({ game, notInLibrary }) => ({
          appId: game.appId,
          title: game.title,
          status: game.check?.status ?? 'no-requirements',
          message: game.check?.message ?? null,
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
