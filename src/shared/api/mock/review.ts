import type { ReviewApi } from '../CmsApi'
import { ApiError } from '../errors'
import type { ReviewAsset, ReviewAssetType, ReviewRecording } from '../types'
import type { MockDb, StoredFile } from './db'
import { soundsOf } from './lexicon'
import { liveOf } from './revisions'
import type { MockRuntime } from './runtime'

/** The API's one text order (its `src/shared/data/collation.ts`): the same on every machine, whatever its language. */
export const collator = new Intl.Collator('und', { sensitivity: 'variant' })

/** The public parts of a language's assets of one type, ordered by text, as the API projects them. */
function assetsOf(db: MockDb, language: string, type: ReviewAssetType): ReviewAsset[] {
  const own = <T extends { readonly languageCode: string }>(records: readonly T[]) => records.filter((r) => r.languageCode === language)
  const spoken = (records: readonly { readonly id: string; readonly text: string; readonly audio: StoredFile | null }[]) =>
    records.map((r): ReviewAsset => ({ type, id: r.id, text: r.text, imageUrl: null, recordings: [{ label: null, audioUrl: r.audio?.dataUrl ?? null }] }))
  const all = (): ReviewAsset[] => {
    switch (type) {
      case 'grapheme':
        return own(db.graphemes).map((g) => ({
          type,
          id: g.id,
          text: g.text,
          imageUrl: g.image?.dataUrl ?? null,
          recordings: soundsOf(db, g.id).map((s): ReviewRecording => ({
            label: db.phonemes.find((p) => p.id === s.phonemeId)?.label ?? '?',
            audioUrl: s.audio?.dataUrl ?? null,
          })),
        }))
      case 'word':
        return spoken(own(db.words))
      case 'syllable':
        return spoken(own(db.syllables))
      case 'sentence':
        return spoken(own(db.sentences))
      default: {
        const exhaustive: never = type
        return exhaustive
      }
    }
  }
  return all().sort((a, b) => collator.compare(a.text, b.text) || collator.compare(a.id, b.id))
}

/** `/api/review` in memory (Git Issue 61): reads only, in the languages an admin gave the signed-in reviewer. */
export function mockReview(rt: MockRuntime): ReviewApi {
  const mine = () => rt.db.users.find((u) => u.email === rt.actor())?.reviewLanguages ?? []
  const requireLanguage = (code: string) => {
    if (!mine().includes(code)) throw new ApiError('You do not review this language', 403)
  }
  return {
    languages: () =>
      rt.call('reviewer', () => {
        const codes = mine()
        return rt.db.languages.filter((l) => codes.includes(l.code)).map((l) => ({ code: l.code, displayName: l.displayName }))
      }),
    assets: ({ language, type, limit, offset }) =>
      rt.call('asset-reviewer', () => {
        requireLanguage(language)
        const all = assetsOf(rt.db, language, type)
        return { items: all.slice(offset, offset + limit), total: all.length, limit, offset }
      }),
    games: (language) =>
      rt.call('game-reviewer', () => {
        requireLanguage(language)
        // As the API: what the last Publish or rollback made live, never today's manifest, and nothing of a language
        // that is no longer Active. A game with a part the CMS no longer has is left out whole.
        const live = liveOf(rt.db)
        const active = rt.db.languages.find((l) => l.code === language)?.status === 'active'
        if (!active || !live) return []
        return (rt.db.revisions.files[String(live.number)] ?? [])
          .filter((app) => app.langCode === language)
          .flatMap((app) => {
            const packs = app.itemIds.flatMap((id) => rt.db.items.filter((item) => item.id === id).map(({ kind, version }) => ({ kind, version })))
            return packs.length === app.itemIds.length ? [{ appKey: app.appId.split('::')[0] ?? '', title: app.title, packs }] : []
          })
      }),
  }
}
