import type { ReviewApi } from '../CmsApi'
import { REVIEW_ASSET_TYPES, type ReviewAssetPage, type ReviewGame, type ReviewLanguage } from '../types'
import { array, nullable, number, object, oneOf, string, type Decoder } from './decode'
import type { Transport } from './transport'

const language: Decoder<ReviewLanguage> = object({ code: string, displayName: string })

const assetPage: Decoder<ReviewAssetPage> = object({
  items: array(
    object({
      type: oneOf(REVIEW_ASSET_TYPES),
      id: string,
      text: string,
      imageUrl: nullable(string),
      recordings: array(object({ label: nullable(string), audioUrl: nullable(string) })),
    }),
  ),
  total: number,
  limit: number,
  offset: number,
})

const game: Decoder<ReviewGame> = object({
  appKey: string,
  title: string,
  packs: array(object({ kind: oneOf(['engine', 'core', 'lang']), version: number })),
})

/** What an outside reviewer reads (Git Issue 61; contract: `/api/review`, session only, reviewers only). */
export function httpReview(transport: Transport): ReviewApi {
  return {
    languages: () => transport.request('GET', '/api/review/languages', array(language)),
    assets: ({ language: code, type, limit, offset }) =>
      transport.request('GET', '/api/review/assets', assetPage, { query: { language: code, type, limit: String(limit), offset: String(offset) } }),
    games: (code) => transport.request('GET', '/api/review/games', array(game), { query: { language: code } }),
  }
}
