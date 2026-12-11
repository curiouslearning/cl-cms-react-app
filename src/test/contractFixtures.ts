/**
 * Answers shaped exactly like cl-cms-express-api's contract (docs/openapi.yaml v0.3.0), including the fields the SPA
 * ignores, for the HTTP client's contract specs.
 */

export const T = '2026-10-01T09:00:00.000Z'

export const sessionUserJson = {
  email: 'editor@curiouslearning.org',
  name: 'Ed Itor',
  picture: null,
  role: 'user',
  permissions: { canUpload: true, canEdit: true, canManageUsers: false },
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

export const reservedEngineJson = {
  slug: 'wordgarden',
  initialized: true,
  createdBy: 'admin@curiouslearning.org',
  createdAt: T,
  engine: engineJson,
}

export const coreSlugJson = { engineSlug: 'storybook', slug: 'the-lion', createdBy: null, createdAt: T }

export const manifestEntryJson = {
  engineSlug: 'wordgarden',
  bookSlug: null,
  langCode: 'sw',
  channel: 'production',
  pinnedVersion: null,
  title: null,
  userType: null,
  cacheable: true,
}

export const resolvedEntryJson = {
  entry: manifestEntryJson,
  valid: true,
  development: false,
  problems: [],
  title: 'Word Garden',
  packs: [{ name: 'lang-sw', itemId: contentItemJson.id, version: 3, size: 2048, status: 'production' }],
}

export const manifestSummaryJson = {
  id: '7a2b3c40-0000-4000-8000-000000000002',
  type: 'language',
  name: 'Swahili',
  langCode: 'sw',
  displayName: 'Swahili',
  displayNameNative: 'Kiswahili',
  description: '',
  enabled: true,
  devOnly: false,
  protected: false,
  entryCount: 1,
  devEntryCount: 0,
  brokenEntryCount: 0,
  publicUrl: 'https://public.example.org/static/manifests/7a2b3c40-0000-4000-8000-000000000002.json',
  updatedBy: 'editor@curiouslearning.org',
  updatedAt: T,
  createdAt: T,
}

export const manifestJson = { ...manifestSummaryJson, entries: [manifestEntryJson], resolved: [resolvedEntryJson] }

const rebuildStateJson = {
  state: 'current',
  running: false,
  scheduled: false,
  mode: 'full',
  phase: null,
  currentItem: null,
  pendingReasons: [],
  requestId: 12,
  completionId: 12,
  startedAt: T,
  finishedAt: T,
  error: null,
  lastResult: { ok: true, written: 4, skipped: 10, deleted: 0, total: 14, ms: 120, errors: [] },
}

const publishStateJson = {
  state: 'pending',
  running: false,
  intendedRevision: 12,
  representedRevision: 10,
  runningRevision: null,
  startedAt: null,
  finishedAt: T,
  failedAt: null,
  error: null,
  lastResult: {
    ok: true,
    copied: 3,
    upToDate: 11,
    deleted: 0,
    total: 14,
    ms: 300,
    error: null,
    cdnInvalidated: null,
    cdnError: null,
  },
}

export const deliveryStatusJson = {
  cms: { backend: 'mock', artifacts: 14 },
  public: { backend: 'mock', artifacts: 14 },
  baseUrl: 'https://cms-bucket.example.org',
  publicBaseUrl: 'https://public.example.org',
  cdnEnabled: false,
  lastPublishAt: T,
  daysSincePublish: 1,
  rebuild: rebuildStateJson,
  publish: publishStateJson,
}

export const rebuildAcceptedJson = rebuildStateJson
export const publishAcceptedJson = publishStateJson

export const changesJson = {
  since: T,
  changes: {
    uploaded: [{ label: 'wordgarden / sw v3', by: 'contributor@curiouslearning.org', at: T, status: 'development' }],
    promoted: [{ label: 'wordgarden / sw v2', by: null, at: T, currentStatus: 'production' }],
    demoted: [],
    manifests: [
      { id: manifestSummaryJson.id, name: 'Swahili', type: 'language', langCode: 'sw', updatedAt: T, updatedBy: null },
    ],
    languages: [{ code: 'sw', displayName: 'Swahili', createdAt: T }],
  },
}

export const tokenJson = {
  id: '8b3c4d50-0000-4000-8000-000000000003',
  ownerEmail: 'editor@curiouslearning.org',
  name: 'ci bot',
  permission: 'upload',
  last4: 'a1b2',
  createdAt: T,
}

export const createdTokenJson = { ...tokenJson, token: `crmcp_${'0'.repeat(44)}a1b2` }

export const userJson = {
  email: 'contributor@curiouslearning.org',
  role: 'contributor',
  note: null,
  addedBy: 'admin@curiouslearning.org',
  autoAddManifest: manifestSummaryJson.id,
  createdAt: T,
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
  createdAt: T,
  updatedAt: T,
}

export const soundJson = {
  id: '0b9d7c1e-0000-4000-8000-000000000201',
  graphemeId: '0b9d7c1e-0000-4000-8000-000000000301',
  phoneme: { id: phonemeJson.id, label: '/k/', ipa: 'k' },
  hasAudio: true,
  sortOrder: 0,
  publicAudioUrl:
    'https://api.example.org/api/public/graphemes/0b9d7c1e-0000-4000-8000-000000000301/sounds/0b9d7c1e-0000-4000-8000-000000000201/audio',
  audioKey: 'graphemes/0b9d7c1e-0000-4000-8000-000000000301/sounds/0b9d7c1e-0000-4000-8000-000000000201/audio.mp3',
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

export const contentSummaryJson = {
  id: '6f1c2a3b-0000-4000-8000-000000000601',
  appId: appSummaryJson.id,
  name: 'English – starter levels',
  langCode: 'en',
  schemaVersion: '1.0.0',
  createdAt: T,
  updatedAt: T,
  createdBy: 'editor@curiouslearning.org',
  updatedBy: 'editor@curiouslearning.org',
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
}

export const appContentJson = {
  ...contentSummaryJson,
  data: { title: 'Feed the Monster', Levels: [] },
  version: contentVersionSummaryJson,
  resolvedAt: null,
  outdatedReferences: [],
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
