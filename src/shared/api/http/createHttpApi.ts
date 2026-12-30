import type { CmsApi } from '../CmsApi'
import { firebaseGoogleSignIn } from '../firebase/firebaseGoogleSignIn'
import type { GoogleSignIn } from '../googleSignIn'
import { httpActivityLibrary } from './activityLibrary'
import { httpAuditLog } from './auditLog'
import { httpAppContents, httpApps } from './apps'
import { httpContent } from './content'
import { httpGameManifests } from './gameManifests'
import { httpGroups } from './groups'
import { httpReviewAssignments } from './reviewAssignments'
import { httpGraphemes } from './graphemes'
import { httpHome } from './home'
import { httpLanguages } from './languages'
import { httpLibrary } from './library'
import { httpPhonemes } from './phonemes'
import { httpRequirements } from './requirements'
import { httpReview } from './review'
import { httpRevisions } from './revisions'
import { httpLanguageApps } from './languageApps'
import { httpSchemas } from './schemas'
import { httpSentences } from './sentences'
import { httpUiTexts } from './uiTexts'
import { httpSession } from './session'
import { httpSlugs } from './slugs'
import { httpStateMachines } from './stateMachines'
import { httpSyllables } from './syllables'
import { httpTokens } from './tokens'
import { createTransport, type FetchLike } from './transport'
import { httpUploads } from './uploads'
import { httpUsers } from './users'
import { httpWords } from './words'

export interface HttpApiOptions {
  /** Origin (and optional path) of the CMS API; `''` means same origin (the dev proxy). `createApi` strips a trailing slash. */
  readonly baseUrl: string
  /** Defaults to the browser's `fetch`; injectable for tests. */
  readonly fetch?: FetchLike
  /** Google sign-in for a Firebase server (spec 010); defaults to Firebase's, loaded on first use. Injectable for tests. */
  readonly googleSignIn?: GoogleSignIn
}

const browserFetch: FetchLike = (input, init) => window.fetch(input, init)

/**
 * The client for cl-cms-express-api contract v0.4.0 (specs/003-http-client/contracts/http-mapping.md) and the graphemes
 * and words contract v1 (specs/007-graphemes-words/contracts/graphemes-words-contract.md) and the app management contract
 * (specs/008-app-management/contracts/app-management-contract.md): all 175 `CmsApi` members (spec 013 adds the schema versions, activation, content versions and usages of contract v5 §8.1–§8.5; the language library adds syllables, sentences and the library and snapshots of spec 016).
 */
export function createHttpApi({ baseUrl, fetch = browserFetch, googleSignIn = firebaseGoogleSignIn() }: HttpApiOptions): CmsApi {
  const transport = createTransport({ baseUrl, fetch })
  return {
    session: httpSession(transport, googleSignIn),
    languages: httpLanguages(transport),
    stateMachines: httpStateMachines(transport),
    content: httpContent(transport, baseUrl, fetch),
    slugs: httpSlugs(transport),
    uploads: httpUploads(transport),
    tokens: httpTokens(transport),
    users: httpUsers(transport),
    graphemes: httpGraphemes(transport, baseUrl),
    phonemes: httpPhonemes(transport),
    words: httpWords(transport, baseUrl),
    syllables: httpSyllables(transport, baseUrl),
    sentences: httpSentences(transport, baseUrl),
    uiTexts: httpUiTexts(transport, baseUrl),
    library: httpLibrary(transport, baseUrl),
    apps: httpApps(transport),
    schemas: httpSchemas(transport),
    appContents: httpAppContents(transport),
    requirements: httpRequirements(transport),
    revisions: httpRevisions(transport),
    languageApps: httpLanguageApps(transport),
    activityLibrary: httpActivityLibrary(transport),
    home: httpHome(transport),
    gameManifests: httpGameManifests(transport),
    groups: httpGroups(transport),
    reviewAssignments: httpReviewAssignments(transport, baseUrl),
    auditLog: httpAuditLog(transport),
    review: httpReview(transport),
  }
}
