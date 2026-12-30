/**
 * Answers shaped exactly like cl-cms-express-api's contract (docs/openapi.yaml v0.4.0), including the fields the SPA
 * ignores, for the HTTP client's contract specs. contractFixtures.spec.ts checks each one against the committed
 * snapshot of the contract's schemas (src/test/contract/openapi-schemas.json, spec 076).
 */

/** The contract version these fixtures follow; it must equal the snapshot's. */
export const CONTRACT_VERSION = '0.4.0'

export const T = '2026-10-01T09:00:00.000Z'

export const sessionUserJson = {
  // The user's stable id (API spec 037); the SPA does not read it.
  id: '6f1c2a3b-0000-4000-8000-000000000001',
  email: 'editor@curiouslearning.org',
  name: 'Ed Itor',
  picture: null,
  role: 'user',
  permissions: { canUpload: true, canEdit: true, canManageUsers: false, canAddReviewers: false, canUseReviewAssignments: false },
}

export const signedOutJson = { authenticated: false, provider: 'mock', user: null }
export const signedInJson = { authenticated: true, provider: 'mock', user: sessionUserJson }

/** Spec 010: a Firebase server's settings, as on every `GET /api/me` and sign-in answer (contract A2). */
export const firebaseConfigJson = { apiKey: 'AIza-test', authDomain: 'cms-auth.firebaseapp.com', projectId: 'cms-auth', tenantId: null }
export const firebaseSignedOutJson = { authenticated: false, provider: 'firebase', user: null, firebase: firebaseConfigJson }
export const firebaseSignedInJson = { authenticated: true, provider: 'firebase', user: sessionUserJson, firebase: firebaseConfigJson }

/** `GET /api/languages/_states` (CLT-122, Addendum A2). */
export const languageStatesJson = {
  initial: 'draft',
  states: [
    { value: 'draft', label: 'In setup', pickable: true },
    { value: 'active', label: 'Active', pickable: true },
    { value: 'retired', label: 'Retired', pickable: false },
  ],
  transitions: [
    { from: 'draft', to: 'active', label: 'Activate' },
    { from: 'active', to: 'draft', label: 'Move to setup' },
    { from: 'draft', to: 'retired', label: 'Retire', confirm: 'A language with content is retired, not deleted.' },
    { from: 'active', to: 'retired', label: 'Retire', confirm: 'A language with content is retired, not deleted.' },
    { from: 'retired', to: 'active', label: 'Reactivate' },
  ],
}

export const languageJson = {
  code: 'sw',
  tagId: 'Swahili',
  displayName: 'Swahili',
  displayNameNative: 'Kiswahili',
  languageInEnglishName: 'Swahili',
  description: 'East Africa',
  status: 'active',
  allowedTransitions: ['draft', 'retired'],
  script: 'Latin',
  direction: 'ltr',
  counts: { graphemes: 30, phonemes: 28, words: 512, sentences: 12 },
  createdAt: T,
  gamesInProduction: 2,
  gamesInDevelopment: 1,
}

export const engineJson = {
  slug: 'wordgarden',
  title: 'Word Garden',
  urlTemplate: 'https://games.example.org/wordgarden/{lang}',
  userType: 'child',
  hasCoreLevel: false,
  orientation: 'landscape',
  cacheable: true,
  createdAt: T,
}

export const contentItemJson = {
  id: '6f1c2a10-0000-4000-8000-000000000001',
  kind: 'lang',
  engineSlug: 'wordgarden',
  engineTitle: 'Word Garden',
  engineHasCoreLevel: false,
  bookSlug: null,
  bookTitle: null,
  langCode: 'sw',
  languageDisplayName: 'Swahili',
  version: 3,
  versionNotes: 'Fix audio',
  status: 'development',
  size: 2048,
  filename: 'pack.zip',
  hasIcon: true,
  uploadedBy: 'contributor@curiouslearning.org',
  promotedBy: null,
  promotedAt: null,
  createdAt: T,
}

/** Git Issue 148: a version two manifests pin (`pinnedBy`, since the API's Git Issue 121); left out when none does. */
export const pinnedContentItemJson = {
  ...contentItemJson,
  pinnedBy: [
    { id: '7a2b3c40-0000-4000-8000-000000000001', name: 'Swahili', langCode: 'sw' },
    { id: '7a2b3c40-0000-4000-8000-000000000002', name: 'Swahili study', langCode: 'sw' },
  ],
}

/** Git Issue 58: a version uploaded and published since provenance is recorded, answered for its one language. */
export const contentItemProvenanceJson = {
  itemId: contentItemJson.id,
  origin: {
    kind: 'upload',
    snapshotId: null,
    uploadedAt: T,
    uploadedBy: { userId: '6f1c2a3b-0000-4000-8000-000000000001', role: 'user' },
    sha256: 'ab'.repeat(32),
  },
  published: {
    revision: 4,
    publishedAt: T,
    rollbackOf: null,
    live: true,
    languages: [
      {
        langCode: 'sw',
        apps: ['wordgarden::sw'],
        record: {
          snapshotId: 'sw-2026-10-01.1',
          assetsTotal: 1,
          reviewStates: { notReviewed: 0, aiChecked: 0, nativeReviewed: 1, problemFound: 0 },
          assets: [
            {
              key: 'sw.word.paka',
              audioFingerprint: 'cd'.repeat(32),
              review: { state: 'nativeReviewed', changedSince: false },
              recordings: [{ soundId: null, version: 2, state: 'notReviewed', changedSince: false }],
            },
          ],
        },
      },
    ],
  },
}

export const reservedEngineJson = {
  slug: 'wordgarden',
  initialized: true,
  createdBy: 'admin@curiouslearning.org',
  createdAt: T,
  engine: engineJson,
}

export const coreSlugJson = { engineSlug: 'storybook', slug: 'the-lion', createdBy: null, createdAt: T }

export const tokenJson = {
  id: '8b3c4d50-0000-4000-8000-000000000003',
  ownerEmail: 'editor@curiouslearning.org',
  name: 'ci bot',
  permission: 'upload',
  last4: 'a1b2',
  createdAt: T,
  // 90 days after createdAt (the API's spec 070); the Tokens page does not show it yet.
  expiresAt: '2026-12-30T09:00:00.000Z',
}

export const createdTokenJson = { ...tokenJson, token: `crmcp_${'0'.repeat(44)}a1b2` }

export const userJson = {
  id: '6f1c2b0e-4a5d-4c8e-9b7a-2d3e4f5a6b7c',
  email: 'contributor@curiouslearning.org',
  role: 'contributor',
  note: null,
  addedBy: 'admin@curiouslearning.org',
  // The API still sends the old auto-add manifest until #45; the client does not read it (spec 044).
  autoAddManifest: '7a2b3c40-0000-4000-8000-000000000002',
  createdAt: T,
  status: 'active',
  deactivatedAt: null,
  reviewLanguages: [],
}

// Git Issue 61: what an outside reviewer reads.
export const reviewLanguageJson = { code: 'sw', displayName: 'Swahili' }

export const reviewAssetPageJson = {
  items: [
    {
      type: 'grapheme',
      id: '8d3e4d62-2222-4222-8222-6b7c8d9e0f12',
      text: 'ch',
      imageUrl: 'https://cms.example.org/api/public/graphemes/g1/image',
      recordings: [
        { label: '/tʃ/', audioUrl: 'https://cms.example.org/api/public/graphemes/g1/sounds/s1/audio' },
        { label: '/k/', audioUrl: null },
      ],
    },
  ],
  total: 101,
  limit: 50,
  offset: 100,
}

export const reviewGameJson = { appKey: 'story-reader:moon-song', title: 'Moon Song', packs: [{ kind: 'engine', version: 3 }, { kind: 'lang', version: 1 }] }

/** A deactivated user, as `GET /api/users?status=all` lists them (Git Issue 117). */
export const deactivatedUserJson = {
  ...userJson,
  id: '6f1c2b0e-4a5d-4c8e-9b7a-2d3e4f5a6b7d',
  email: 'former@curiouslearning.org',
  status: 'deactivated',
  deactivatedAt: T,
}

/** The contract's error envelope. */
export function errorJson(code: string, message: string, details?: unknown) {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } }
}

// ── Graphemes, phonemes and words (spec 007, contract v1) ───────────────────

export const phonemeJson = {
  id: '0b9d7c1e-0000-4000-8000-000000000101',
  languageCode: 'en',
  label: '/k/',
  ipa: 'k',
}

export const soundJson = {
  id: '0b9d7c1e-0000-4000-8000-000000000201',
  graphemeId: '0b9d7c1e-0000-4000-8000-000000000301',
  phoneme: { id: phonemeJson.id, label: '/k/', ipa: 'k' },
  hasAudio: true,
  sortOrder: 0,
  publicAudioUrl:
    'https://api.example.org/api/public/graphemes/0b9d7c1e-0000-4000-8000-000000000301/sounds/0b9d7c1e-0000-4000-8000-000000000201/audio',
}

export const graphemeJson = {
  id: '0b9d7c1e-0000-4000-8000-000000000301',
  languageCode: 'en',
  text: 'c',
  notes: 'hard and soft',
  hasImage: false,
  sounds: [soundJson],
  createdAt: T,
  updatedAt: T,
}

export const wordJson = {
  id: '0b9d7c1e-0000-4000-8000-000000000401',
  languageCode: 'en',
  text: 'cat',
  hasAudio: false,
  publicAudioUrl: null,
  gloss: 'a small furry pet',
  tags: ['animal'],
  segments: [{ position: 0, sound: { ...soundJson, graphemeText: 'c' } }],
  createdAt: T,
  updatedAt: T,
}

// ── Apps and their contents (spec 008, docs/app-management/contract.md) ─────

export const appSchemaJson = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  'x-schema-version': '1.0.0',
  type: 'object',
  required: ['title'],
  properties: { title: { type: 'string' } },
}

export const appSummaryJson = {
  id: '6f1c2a3b-0000-4000-8000-000000000501',
  name: 'Feed The Monster',
  url: 'http://localhost:8080/',
  schemaVersion: '1.0.0',
  contentCount: 1,
  createdAt: T,
  updatedAt: T,
  schemaRevision: 1,
  latestSchemaRevision: 1,
  schemaStatus: 'current',
  // Spec 040 (API): the engine whose gameplay data schema the app holds; null when not linked.
  engineSlug: null,
}

export const appJson = {
  id: appSummaryJson.id,
  name: 'Feed The Monster',
  url: 'http://localhost:8080/',
  schema: appSchemaJson,
  schemaVersion: '1.0.0',
  contentCount: 1,
  createdAt: T,
  updatedAt: T,
  createdBy: 'admin@curiouslearning.org',
  // Deprecated (contract v5 §8.2) but still sent by the API; the client drops them.
  schemaUrl: 'http://localhost:8080/content-schema.json',
  schemaFetchedAt: null,
  schemaRevision: 1,
  latestSchemaRevision: 1,
  schemaStatus: 'current',
  engineSlug: null,
  // No `schemaProblems`: the API sends it only when `schemaStatus` is `needs-import` (contract v5.1 §8.2).
}

// ── Schema versions (spec 013, contract v5 §8.1) ─────────────────────────────

export const definitionJson = {
  format: 'cms-definition/1',
  schemaVersion: '1.0.0',
  root: { type: 'object', fields: [{ key: 'title', required: true, node: { type: 'string' } }] },
  definitions: {},
}

export const versionSuggestionJson = { latest: null, bump: 'initial', suggested: '1.0.0', breakingChanges: [], additiveChanges: [] }

export const schemaVersionSummaryJson = {
  id: '6f1c2a3b-0000-4000-8000-000000000701',
  appId: appSummaryJson.id,
  revision: 1,
  schemaVersion: '1.0.0',
  source: 'builder',
  sourceUrl: null,
  createdAt: T,
  createdBy: 'admin@curiouslearning.org',
  contentCount: 1,
  missingContentCount: 0,
  active: true,
  latest: true,
}

export const schemaVersionJson = {
  ...schemaVersionSummaryJson,
  definition: definitionJson,
  compiled: appSchemaJson,
  publicSchema: appSchemaJson,
  warnings: [],
  versionSuggestion: versionSuggestionJson,
}

export const checkResultJson = {
  ok: true,
  errors: [],
  warnings: [{ code: 'NESTING_DEEP', severity: 'warning', message: 'Deep', path: '/a', at: '/root/fields/0/node', depth: 4 }],
  compiled: appSchemaJson,
  publicSchema: appSchemaJson,
  versionSuggestion: versionSuggestionJson,
}

/** Git Issue 119: `GET /api/apps/{id}/schema/proposal`, the schema an engine upload proposed. */
export const schemaProposalJson = {
  ...checkResultJson,
  definition: definitionJson,
  source: 'import-upload',
  sourceUrl: null,
  appId: appSummaryJson.id,
  contentItemId: '6f1c2a3b-0000-4000-8000-000000000301',
  engineSlug: 'feed-the-monster',
  uploadedBy: 'editor@curiouslearning.org',
  createdAt: T,
}

export const contentSummaryJson = {
  id: '6f1c2a3b-0000-4000-8000-000000000601',
  appId: appSummaryJson.id,
  name: 'English – starter levels',
  langCode: 'en',
  schemaVersion: '1.0.0',
  createdAt: T,
  updatedAt: T,
  // The API adds the content's public address; the client builds launch addresses itself (research R3).
  publicUrl: 'http://localhost:3000/api/public/contents/6f1c2a3b-0000-4000-8000-000000000601',
  // Spec 013, contract v5 §8.3.
  schemaRevision: 1,
  versions: [
    {
      id: '6f1c2a3b-0000-4000-8000-000000000801',
      schemaRevision: 1,
      schemaVersion: '1.0.0',
      createdAt: T,
      createdBy: 'editor@curiouslearning.org',
      active: true,
      schemaOutdated: false,
      referencesOutdated: false,
    },
  ],
  schemaOutdated: false,
  referencesOutdated: false,
  previousReleaseEdit: false,
  publicStatus: 'served',
  // Git Issue 120: the pending drafts an AI client wrote; `proposed` for a document an AI client created.
  drafts: [],
  proposed: false,
}

/** A pending draft as a content lists it (Git Issue 120). */
export const draftContentVersionJson = {
  id: '6f1c2a3b-0000-4000-8000-000000000802',
  schemaRevision: 1,
  schemaVersion: '1.0.0',
  createdAt: T,
  createdBy: 'editor@curiouslearning.org',
  source: 'editor',
}

export const contentVersionSummaryJson = {
  id: '6f1c2a3b-0000-4000-8000-000000000801',
  contentId: contentSummaryJson.id,
  schemaRevision: 1,
  schemaVersion: '1.0.0',
  source: 'editor',
  basedOnVersionId: null,
  createdAt: T,
  createdBy: 'editor@curiouslearning.org',
  live: true,
  served: true,
  schemaOutdated: false,
  hasReferences: false,
  resolvedAt: null,
  draftStatus: null,
  reviewedBy: null,
  reviewedAt: null,
}

/** A content with an AI client's pending draft, shown on its live version (Git Issue 120). */
export const contentWithDraftJson = {
  ...contentSummaryJson,
  drafts: [draftContentVersionJson],
}

/** A proposed document (Git Issue 120): an AI client created it, its draft waits; no version, not served. */
export const proposedContentJson = {
  ...contentSummaryJson,
  id: '6f1c2a3b-0000-4000-8000-000000000803',
  name: 'English – from AI',
  schemaRevision: null,
  versions: [],
  schemaOutdated: true,
  publicStatus: 'missing-version',
  drafts: [{ ...draftContentVersionJson, id: '6f1c2a3b-0000-4000-8000-000000000804' }],
  proposed: true,
}

/** The draft's own version summary: never live or served. */
export const pendingDraftVersionJson = {
  ...contentVersionSummaryJson,
  id: draftContentVersionJson.id,
  live: false,
  served: false,
  draftStatus: 'pending',
}

export const appContentJson = {
  ...contentSummaryJson,
  // Who made and last changed it: on the detail only (the contract's AppContent), not in the list.
  createdBy: 'editor@curiouslearning.org',
  updatedBy: 'editor@curiouslearning.org',
  data: { title: 'Feed the Monster', Levels: [] },
  version: contentVersionSummaryJson,
  resolvedAt: null,
  outdatedReferences: [],
}

/** A language version that could not be filled (Git Issue 55): what the target library lacks; nothing stored. */
export const languageVersionResultJson = {
  sourceContentId: contentSummaryJson.id,
  sourceVersionId: contentVersionSummaryJson.id,
  langCode: 'sw',
  name: contentSummaryJson.name,
  schemaRevision: 1,
  schemaVersion: '1.0.0',
  references: 3,
  filled: 1,
  matched: [
    { path: '/Levels/0/Words/0', type: 'word', sourceId: '6f1c2a3b-0000-4000-8000-000000000908', targetId: '6f1c2a3b-0000-4000-8000-000000000909', label: 'cat', targetLabel: 'paka', chosen: false },
  ],
  missing: [{ path: '/Levels/0/Letter', type: 'grapheme', sourceId: '6f1c2a3b-0000-4000-8000-000000000905', label: 'c' }],
  missingByType: { grapheme: 1, word: 0, sound: 0, syllable: 0, sentence: 0 },
  needsChoice: [
    {
      path: '/Levels/0/Words/1',
      type: 'word',
      sourceId: '6f1c2a3b-0000-4000-8000-000000000910',
      label: 'bat',
      candidates: [
        { id: '6f1c2a3b-0000-4000-8000-000000000911', label: 'popo' },
        { id: '6f1c2a3b-0000-4000-8000-000000000912', label: 'gongo' },
      ],
    },
  ],
  ready: false,
  dryRun: false,
  pendingDraft: { id: '6f1c2a3b-0000-4000-8000-000000000913', createdBy: 'editor@curiouslearning.org', createdAt: T, source: 'editor' },
  supersededDraftId: null,
  content: null,
}

/** A language version stored as a pending draft of a new proposed document (Git Issue 55). */
export const languageVersionCreatedJson = {
  ...languageVersionResultJson,
  filled: 3,
  matched: [
    ...languageVersionResultJson.matched,
    { path: '/Levels/0/Letter', type: 'grapheme', sourceId: '6f1c2a3b-0000-4000-8000-000000000905', targetId: '6f1c2a3b-0000-4000-8000-000000000914', label: 'c', targetLabel: 'c', chosen: false },
    { path: '/Levels/0/Words/1', type: 'word', sourceId: '6f1c2a3b-0000-4000-8000-000000000910', targetId: '6f1c2a3b-0000-4000-8000-000000000911', label: 'bat', targetLabel: 'popo', chosen: true },
  ],
  missing: [],
  missingByType: { grapheme: 0, word: 0, sound: 0, syllable: 0, sentence: 0 },
  needsChoice: [],
  ready: true,
  pendingDraft: null,
  content: {
    ...appContentJson,
    id: '6f1c2a3b-0000-4000-8000-000000000906',
    langCode: 'sw',
    schemaRevision: null,
    versions: [],
    publicStatus: 'missing-version',
    proposed: true,
    drafts: [{ ...draftContentVersionJson, id: '6f1c2a3b-0000-4000-8000-000000000907' }],
    version: { ...contentVersionSummaryJson, id: '6f1c2a3b-0000-4000-8000-000000000907', contentId: '6f1c2a3b-0000-4000-8000-000000000906', source: 'generated', live: false, served: false, draftStatus: 'pending' },
  },
}

/** A content whose sentence reference changed since it was resolved (Git Issue 114: the new kinds in outdated references). */
export const outdatedSentenceContentJson = {
  ...appContentJson,
  referencesOutdated: true,
  version: { ...contentVersionSummaryJson, hasReferences: true, resolvedAt: T },
  resolvedAt: T,
  outdatedReferences: [{ path: '/Line', type: 'sentence', id: '6f1c2a3b-0000-4000-8000-000000000901', reason: 'changed' }],
}

/** The 422 for a schema the API couldn't load from the app (contract v2 §4). */
export const schemaFetchFailedJson = {
  error: {
    code: 'SCHEMA_FETCH_FAILED',
    message: 'Could not fetch the app schema from http://localhost:8080/content-schema.json: HTTP 404',
  },
}

/** The backend's 422 for a document that doesn't match its app's schema (draft spec 010: problems in `details`). */
export const contentInvalidJson = {
  error: {
    code: 'CONTENT_INVALID',
    message: 'Content does not match the app schema (2 problems)',
    details: [
      { path: '/', message: "must have required property 'title'" },
      { path: '/Levels/0/LevelMeta', message: 'must be object' },
    ],
  },
}

// ── Revisions (spec 021, the API's spec 032) ────────────────────────────────

/** A published revision, as `POST /api/revisions` answers it (201) and `GET /api/revisions/live` lists it. */
export const revisionJson = {
  number: 4,
  state: 'published',
  startedBy: 'editor@curiouslearning.org',
  startedAt: '2026-11-20T09:30:00.000Z',
  finishedAt: '2026-11-20T09:30:02.000Z',
  summary: { languageCount: 2, appCount: 3 },
  warnings: [],
  rollbackOf: null,
}

/** A publish that is running (`GET /api/revisions/live`'s `running`). */
export const runningRevisionJson = {
  number: 5,
  startedBy: 'other@curiouslearning.org',
  startedAt: '2026-11-20T10:00:00.000Z',
  releasesAt: '2026-11-20T10:10:00.000Z',
}

// ── Revision history, preview and rollback (spec 025, the API's spec 036) ────

/** A rollback, as `POST /api/revisions/{number}/rollback` answers it (201). */
export const rollbackRevisionJson = {
  ...revisionJson,
  number: 6,
  warnings: [{ code: 'RESTORED_INACTIVE_LANGUAGE', langCode: 'en', message: 'The language "en" is retired in the CMS, but the rollback put it back for app users.' }],
  rollbackOf: 4,
}

/** `GET /api/revisions`: a page with a rollback and a failed attempt. */
export const revisionListJson = {
  items: [
    { ...rollbackRevisionJson, error: null },
    { ...revisionJson, number: 5, state: 'failed', summary: null, finishedAt: '2026-11-20T10:00:01.000Z', error: { code: 'MISSING_FILES', message: 'Files are missing.' } },
    { ...revisionJson, error: null },
  ],
  total: 3,
  limit: 20,
  offset: 0,
}

/** `GET /api/revisions/{number}?include=json`. */
export const revisionDetailJson = {
  ...revisionJson,
  error: null,
  files: [
    { path: 'static/v2/languages/es.json', json: { revision: 4 } },
    { path: 'static/v2/index.json', json: { revision: 4 } },
  ],
}

/** `GET /api/revisions/preview`, the contract's example. */
export const revisionPreviewJson = {
  comparedTo: { number: 3, rollbackOf: 1 },
  summary: { languageCount: 2, appCount: 3 },
  anythingToPublish: true,
  changes: [
    {
      langCode: 'en',
      change: 'dropped',
      reason: 'not-active',
      fields: [],
      order: null,
      apps: [{ appId: 'ftm::en', title: 'Feed the Monster', change: 'dropped', titleChange: null, packs: [], fields: [] }],
    },
    {
      langCode: 'es',
      change: 'changed',
      reason: null,
      fields: ['name'],
      order: { from: ['a::es', 'b::es'], to: ['b::es', 'a::es'] },
      apps: [
        {
          appId: 'ftm::es',
          title: 'Alimenta',
          change: 'changed',
          titleChange: { from: 'FTM', to: 'Alimenta' },
          packs: [{ kind: 'lang', from: { id: 'p1', version: 2 }, to: { id: 'p2', version: null } }, { kind: 'core', from: null, to: { id: 'c1', version: 1 } }],
          fields: ['url'],
        },
      ],
    },
  ],
  problems: [
    { langCode: 'es', appId: 'cr::es', problem: { code: 'pack-not-ready', pack: { id: 'p3', kind: 'lang', version: 1 } } },
    { langCode: 'es', appId: 'x::es', problem: { code: 'missing-runtime', missing: 'engine-pack' } },
    { langCode: 'es', appId: 'y::es', problem: { code: 'invalid-engine-settings', field: 'url', reason: 'not a URL' } },
    { langCode: 'es', appId: 'z::es', problem: { code: 'missing-book-pack', bookSlug: 'the-cat' } },
    { langCode: 'es', appId: 'w::es', problem: { code: 'missing-icon', pack: { id: 'p4', kind: 'lang', version: 2 } } },
  ],
}

/** Git Issue 111: `GET /api/home/summary`, with a failed part, a language the audit leaves out and a rollback live. */
export const homeSummaryJson = {
  counts: { languages: { draft: 1, active: 2, retired: 1 }, missingAudio: 41, uiTextNotApproved: 7, appsThatCannotPublish: 1 },
  attention: {
    appProblems: [
      {
        langCode: 'ha',
        appId: 'story-reader:the-cat::ha',
        title: 'The Cat',
        problems: [
          { code: 'missing-book-pack', bookSlug: 'the-cat' },
          { code: 'missing-icon', pack: { id: 'p9', kind: 'lang', version: 3 } },
        ],
      },
    ],
    shortChecks: [
      { langCode: 'sw', appId: 'feed-the-monster::sw', title: 'Feed The Monster', status: 'blocking', message: null },
      { langCode: 'ha', appId: 'sight-words::ha', title: 'Sight Words', status: 'check-failed', message: 'The library check of this language could not run; the error is in the server log' },
    ],
    uiText: [{ langCode: 'ha', displayName: 'Hausa', missing: 5, outOfDate: 2 }],
  },
  publish: {
    live: { number: 41, publishedAt: T, publishedBy: 'editor@curiouslearning.org', rollbackOf: 39, summary: { languageCount: 2, appCount: 5 } },
    running: null,
    pending: {
      comparedTo: { number: 41, rollbackOf: 39 },
      summary: { languageCount: 2, appCount: 6 },
      anythingToPublish: true,
      changes: [{ langCode: 'sw', change: 'changed', reason: null, apps: 1 }],
    },
    pendingError: null,
  },
  languages: [
    {
      code: 'en',
      displayName: 'English',
      status: 'active',
      library: { items: 120, missingAudio: 0 },
      uiText: null,
      apps: { published: 3, total: 3 },
      checks: { complete: 3, warnings: 0, blocking: 0, noRequirements: 0, checkFailed: 0 },
      failed: [],
    },
    {
      code: 'ha',
      displayName: 'Hausa',
      status: 'draft',
      library: null,
      uiText: { total: 20, approved: 13, draft: 0, missing: 5, outOfDate: 2 },
      apps: { published: 0, total: 2 },
      checks: { complete: 0, warnings: 0, blocking: 0, noRequirements: 0, checkFailed: 1 },
      failed: ['library', 'checks'],
    },
  ],
}

/** Git Issue 123: a language manifest with a game, a book game and a game available to add (`GameManifest`). */
export const gameManifestJson = {
  id: '11111111-2222-4333-8444-555555555555',
  purpose: 'language',
  state: 'production',
  langCode: 'sw',
  name: 'Swahili',
  description: '',
  version: 3,
  entryCount: 2,
  visibleCount: 1,
  problemCount: 0,
  createdAt: '2026-12-17T08:00:00.000Z',
  createdBy: 'system',
  updatedAt: '2026-12-18T09:30:00.000Z',
  updatedBy: 'editor@curiouslearning.org',
  entries: [
    {
      appKey: 'wg',
      appId: 'wg::sw',
      engine: 'wg',
      book: null,
      position: 1,
      title: 'Word Garden',
      defaultTitle: 'Word Garden',
      isDefaultTitle: true,
      enabled: true,
      packs: [
        { kind: 'engine', pinned: { id: 'item-e1', version: 1, ready: true }, newest: { id: 'item-e2', version: 2 }, newerAvailable: true },
        { kind: 'lang', pinned: { id: 'item-l1', version: 1, ready: true }, newest: { id: 'item-l1', version: 1 }, newerAvailable: false },
      ],
      icon: { path: 'static/icons/item-l1.png', size: 1200, sha256: 'abc' },
      engineSettings: { orientation: 'portrait', userType: null, cacheable: true, urlTemplate: 'https://g.example/{lang}', url: 'https://g.example/sw' },
      problems: [],
      visible: true,
      check: { status: 'complete', message: null },
    },
    {
      appKey: 'fox:the-fox',
      appId: 'fox:the-fox::sw',
      engine: 'fox',
      book: 'the-fox',
      position: 2,
      title: 'Mbweha',
      defaultTitle: 'The Fox',
      isDefaultTitle: false,
      enabled: false,
      packs: [
        { kind: 'engine', pinned: { id: 'item-f1', version: 4, ready: true }, newest: { id: 'item-f1', version: 4 }, newerAvailable: false },
        { kind: 'core', pinned: null, newest: { id: 'item-c2', version: 2 }, newerAvailable: false },
        { kind: 'lang', pinned: { id: 'item-fl1', version: 1, ready: false }, newest: { id: 'item-fl1', version: 1 }, newerAvailable: false },
      ],
      icon: null,
      engineSettings: null,
      // The contract's problem items declare only `code` (its description adds `kind` and `itemId` for
      // `pinned-version-missing`), so the fixture lists none; the HTTP spec reads one with its fields.
      problems: [],
      visible: false,
      check: { status: 'blocking', message: null },
    },
  ],
  available: [{ appKey: 'counting', engine: 'counting', book: null, defaultTitle: 'Counting', newest: [{ kind: 'engine', id: 'item-k1', version: 1 }, { kind: 'lang', id: 'item-kl1', version: 1 }] }],
}

/** Git Issue 123: the same manifest as a summary (an item of `GET /api/game-manifests`). */
export const gameManifestSummaryJson = {
  id: gameManifestJson.id,
  purpose: gameManifestJson.purpose,
  state: gameManifestJson.state,
  langCode: gameManifestJson.langCode,
  name: gameManifestJson.name,
  description: gameManifestJson.description,
  version: gameManifestJson.version,
  entryCount: gameManifestJson.entryCount,
  visibleCount: gameManifestJson.visibleCount,
  problemCount: gameManifestJson.problemCount,
  createdAt: gameManifestJson.createdAt,
  createdBy: gameManifestJson.createdBy,
  updatedAt: gameManifestJson.updatedAt,
  updatedBy: gameManifestJson.updatedBy,
}

/** `GET /api/groups/{id}` (Git Issue 65): a group with its own Swahili manifest. */
export const groupJson = {
  id: '6b1f4a52-0000-4000-8000-000000000065',
  code: 'pilot-north',
  name: 'Pilot schools, north',
  description: 'Ten schools, first term',
  status: 'open',
  version: 2,
  manifests: [
    {
      langCode: 'sw',
      manifestId: '6b1f4a52-0000-4000-8000-000000000066',
      name: 'Swahili pilot',
      purpose: 'pilot',
      state: 'qa',
      version: 7,
      givenAt: T,
      givenBy: 'editor@curiouslearning.org',
    },
  ],
  createdAt: T,
  createdBy: 'editor@curiouslearning.org',
  updatedAt: T,
  updatedBy: 'editor@curiouslearning.org',
}

/** `POST /api/review-assignments` (Git Issue 62): a review of two Swahili letters. */
export const createdReviewAssignmentJson = {
  assignment: {
    id: '6b1f4a52-0000-4000-8000-000000000062',
    kind: 'asset',
    language: 'sw',
    title: 'Swahili letters 1–2',
    checklist: 'text-audio',
    reviewer: { id: 'u1', email: 'editor@curiouslearning.org', canReview: true },
    dueOn: '2027-01-15',
    state: 'open',
    progress: { items: 2, done: 1, problems: 0 },
    createdAt: T,
    createdBy: 'admin@curiouslearning.org',
  },
  leftOut: 1,
}

/** `GET /api/review-assignments/{id}/items/{assetId}`: a letter whose recording is not answered yet. */
export const reviewAssignmentItemJson = {
  assetId: '6b1f4a52-0000-4000-8000-000000000063',
  type: 'grapheme',
  text: 'a',
  deleted: false,
  checks: [
    { id: '6b1f4a52-0000-4000-8000-000000000064', subject: 'text', soundId: null, verdict: 'ok', comment: 'Clear', answeredAt: T, answeredBy: 'editor@curiouslearning.org' },
    { id: '6b1f4a52-0000-4000-8000-000000000065', subject: 'recording', soundId: 's1', verdict: null, comment: null, answeredAt: null, answeredBy: null },
  ],
  gloss: null,
  imageUrl: '/api/graphemes/6b1f4a52-0000-4000-8000-000000000063/image',
  contentMarker: 'm1',
  changedSince: true,
  recordings: [{ soundId: 's1', label: '/a/', audioVersionId: '6b1f4a52-0000-4000-8000-000000000066', changedSince: true, fileUrl: '/api/library/audio-versions/6b1f4a52-0000-4000-8000-000000000066/file' }],
}

/** `GET /api/review-assignments/{id}`: the review with its items. */
export const reviewAssignmentWithItemsJson = {
  ...createdReviewAssignmentJson.assignment,
  items: [
    {
      assetId: reviewAssignmentItemJson.assetId,
      type: reviewAssignmentItemJson.type,
      text: reviewAssignmentItemJson.text,
      deleted: reviewAssignmentItemJson.deleted,
      checks: reviewAssignmentItemJson.checks,
    },
  ],
}

/** `GET /api/audit-log` (Git Issue 171): a person's access changed (Git Issue 178), a change with a token, a rollback, and a failed publish. */
export const auditEntryListJson = {
  items: [
    {
      id: 'a4',
      kind: 'change',
      outcome: 'succeeded',
      at: T,
      actor: { userId: 'u2', email: 'admin@curiouslearning.org' },
      revision: null,
      rollbackOf: null,
      languages: [],
      manifests: [],
      reason: null,
      change: {
        via: 'session',
        operation: 'PATCH /api/users/{email}',
        path: '/api/users/{email}',
        records: ['u3'],
        status: 200,
        tokenId: null,
        access: { before: { role: 'user', reviewLanguages: [] }, after: { role: 'asset-reviewer', reviewLanguages: ['es', 'fr'] } },
      },
      recordType: 'user',
      people: [{ userId: 'u3', email: 'reviewer@curiouslearning.org' }],
    },
    {
      id: 'a3',
      kind: 'change',
      outcome: 'succeeded',
      at: T,
      actor: { userId: 'u1', email: 'editor@curiouslearning.org' },
      revision: null,
      rollbackOf: null,
      languages: [],
      manifests: [],
      reason: null,
      change: { via: 'bearer', operation: 'PATCH /api/words/{id}', path: '/api/words/w1', records: ['w1'], status: 200, tokenId: 't1', access: null },
      recordType: 'library',
      people: [],
    },
    {
      id: 'a2',
      kind: 'rollback',
      outcome: 'succeeded',
      at: T,
      actor: { userId: 'u1', email: 'editor@curiouslearning.org' },
      revision: 5,
      rollbackOf: 3,
      languages: ['es'],
      manifests: [{ langCode: 'es', manifestId: 'm1', version: 7 }],
      reason: null,
      change: null,
      recordType: 'publish',
      people: [],
    },
    {
      id: 'a1',
      kind: 'publish',
      outcome: 'failed',
      at: T,
      actor: { userId: 'u1', email: 'editor@curiouslearning.org' },
      revision: 4,
      rollbackOf: null,
      languages: [],
      manifests: [],
      reason: { code: 'MISSING_FILES', message: 'Files are missing.' },
      change: null,
      recordType: null,
      people: [],
    },
  ],
  total: 4,
  limit: 50,
  offset: 0,
}

/** `GET /api/languages/{code}/worklist` (Git Issue 41): a letter a game needs, and a word none does. */
export const recordingWorklistJson = {
  languageCode: 'sw',
  counts: { grapheme: 1, syllable: 0, word: 1, sentence: 0 },
  games: [{ appId: 'word-garden:the-fox::sw', title: 'The Fox', status: 'blocking', message: null, short: 13, toRecord: 1, notInLibrary: 12 }],
  toCreate: [{ type: 'word', upTo: 12, tag: 'ftm', maxTextLength: 8, neededBy: [{ appId: 'word-garden:the-fox::sw', title: 'The Fox' }] }],
  items: [
    {
      id: graphemeJson.id,
      key: 'sw.grapheme.c',
      type: 'grapheme',
      text: 'c',
      gloss: null,
      pronunciation: null,
      neededBy: [{ appId: 'word-garden:the-fox::sw', title: 'The Fox' }],
      pendingDraft: null,
      sounds: [{ id: soundJson.id, phoneme: soundJson.phoneme, pendingDraft: true }],
    },
    {
      id: wordJson.id,
      key: 'sw.word.kitabu',
      type: 'word',
      text: 'kitabu',
      gloss: 'book',
      pronunciation: 'k i t a b u',
      neededBy: [],
      pendingDraft: true,
      sounds: null,
    },
  ],
  total: 2,
  limit: 50,
  offset: 0,
}
