import { decode } from '../http/decode'
import { definition as definitionDecoder } from '../http/schemaDto'
import type { Channel, Definition, ItemKind, JsonObject, Manifest, ManifestEntry, Problem } from '../types'
import type {
  AppContentRecord,
  AppRecord,
  ContentVersionRecord,
  GraphemeRecord,
  ItemRecord,
  MockDb,
  PhonemeRecord,
  SchemaVersionRecord,
  SoundRecord,
  SentenceRecord,
  SyllableRecord,
  WordRecord,
} from './db'
import ftmDefinitionJson from './fixtures/ftm-definition.json'
import { compileDefinition } from './schema/compile'
import { guardrails } from './schema/guardrails'
import { addSchemaBuilderDemo } from './seedApps'
// Copy kept in this project (spec 008, research R9): FeedTheMonsterJS/lang/english/ftm_english.json with every
// top-level field and only Levels[0..2]. The app's schema is the import of fixtures/ftm-content-schema.json (spec 013).
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'

/** Mock "now" used by the seed: the delivery status reads "3 days ago" for the last publish. */
export const SEED_NOW = '2026-09-30T09:00:00.000Z'

export const MOCK_EMAILS = {
  admin: 'admin@curiouslearning.org',
  user: 'editor@curiouslearning.org',
  contributor: 'contributor@curiouslearning.org',
} as const

interface ItemSeed {
  readonly kind: ItemKind
  readonly engineSlug: string
  readonly bookSlug?: string
  readonly langCode?: string
  readonly version: number
  readonly status: Channel
  readonly size: number
  readonly day: number
  readonly hasIcon?: boolean
  readonly notes?: string
}

const ITEMS: readonly ItemSeed[] = [
  // Feed The Monster: engine + language (no core level)
  { kind: 'engine', engineSlug: 'feed-the-monster', version: 1, status: 'production', size: 18_874_368, day: 2 },
  {
    kind: 'engine',
    engineSlug: 'feed-the-monster',
    version: 2,
    status: 'development',
    size: 19_136_512,
    day: 28,
    notes: 'Faster boot on low-end devices',
  },
  { kind: 'lang', engineSlug: 'feed-the-monster', langCode: 'en', version: 1, status: 'production', size: 4_718_592, day: 3, hasIcon: true },
  { kind: 'lang', engineSlug: 'feed-the-monster', langCode: 'en', version: 2, status: 'development', size: 4_823_449, day: 29, hasIcon: true, notes: 'New level 12 audio' },
  { kind: 'lang', engineSlug: 'feed-the-monster', langCode: 'sw', version: 1, status: 'production', size: 4_404_019, day: 4, hasIcon: true },
  { kind: 'lang', engineSlug: 'feed-the-monster', langCode: 'hi', version: 1, status: 'development', size: 5_033_164, day: 26 },
  { kind: 'lang', engineSlug: 'feed-the-monster', langCode: 'haitian-creole', version: 1, status: 'production', size: 4_299_161, day: 6, hasIcon: true },
  // Word Garden: engine + core + language
  { kind: 'engine', engineSlug: 'word-garden', version: 1, status: 'production', size: 9_437_184, day: 5 },
  { kind: 'core', engineSlug: 'word-garden', bookSlug: 'the-fox', version: 1, status: 'production', size: 2_621_440, day: 5 },
  { kind: 'core', engineSlug: 'word-garden', bookSlug: 'big-tree', version: 1, status: 'development', size: 2_831_155, day: 27 },
  { kind: 'lang', engineSlug: 'word-garden', bookSlug: 'the-fox', langCode: 'en', version: 1, status: 'production', size: 1_258_291, day: 6, hasIcon: true },
  { kind: 'lang', engineSlug: 'word-garden', bookSlug: 'the-fox', langCode: 'sw', version: 1, status: 'production', size: 1_205_862, day: 7 },
  { kind: 'lang', engineSlug: 'word-garden', bookSlug: 'big-tree', langCode: 'en', version: 1, status: 'development', size: 1_363_148, day: 27, hasIcon: true },
  // Story Reader: engine + core + language
  { kind: 'engine', engineSlug: 'story-reader', version: 1, status: 'production', size: 7_340_032, day: 8 },
  { kind: 'core', engineSlug: 'story-reader', bookSlug: 'lost-kite', version: 1, status: 'production', size: 3_145_728, day: 9 },
  { kind: 'lang', engineSlug: 'story-reader', bookSlug: 'lost-kite', langCode: 'en', version: 1, status: 'production', size: 838_860, day: 9, hasIcon: true },
  { kind: 'lang', engineSlug: 'story-reader', bookSlug: 'lost-kite', langCode: 'hi', version: 1, status: 'development', size: 891_289, day: 25 },
  // Sight Words: engine + language, development only
  { kind: 'engine', engineSlug: 'sight-words', version: 1, status: 'development', size: 5_242_880, day: 24 },
  { kind: 'lang', engineSlug: 'sight-words', langCode: 'en', version: 1, status: 'development', size: 734_003, day: 24 },
]

const at = (day: number) => `2026-09-${String(day).padStart(2, '0')}T10:00:00.000Z`

const itemId = (index: number) => `item-${String(index + 1).padStart(3, '0')}`

function item(seed: ItemSeed, index: number): ItemRecord {
  const promoted = seed.status === 'production'
  return {
    id: itemId(index),
    kind: seed.kind,
    engineSlug: seed.engineSlug,
    bookSlug: seed.bookSlug ?? null,
    langCode: seed.langCode ?? null,
    version: seed.version,
    status: seed.status,
    size: seed.size,
    hasIcon: seed.hasIcon ?? false,
    versionNotes: seed.notes ?? '',
    createdAt: at(seed.day),
    uploadedBy: MOCK_EMAILS.contributor,
    promotedAt: promoted ? at(seed.day + 1) : null,
    promotedBy: promoted ? MOCK_EMAILS.user : null,
    demotedAt: null,
    demotedBy: null,
  }
}

const entry = (e: Partial<ManifestEntry> & Pick<ManifestEntry, 'engineSlug' | 'langCode'>): ManifestEntry => ({
  bookSlug: null,
  channel: 'production',
  pinnedVersion: null,
  title: null,
  userType: null,
  cacheable: true,
  ...e,
})

const MANIFESTS: readonly Manifest[] = [
  {
    id: 'mf-all-development',
    type: 'other',
    name: 'all-development',
    langCode: null,
    displayName: '',
    displayNameNative: '',
    description: 'Every uploaded language pack, on the development channel.',
    enabled: true,
    entries: [
      entry({ engineSlug: 'feed-the-monster', langCode: 'hi', channel: 'development' }),
      entry({ engineSlug: 'word-garden', bookSlug: 'big-tree', langCode: 'en', channel: 'development' }),
      entry({ engineSlug: 'sight-words', langCode: 'en', channel: 'development' }),
    ],
    updatedAt: at(27),
    updatedBy: null,
  },
  {
    id: 'mf-en',
    type: 'language',
    name: 'English',
    langCode: 'en',
    displayName: 'English',
    displayNameNative: 'English',
    description: 'Production catalogue for English.',
    enabled: true,
    entries: [
      entry({ engineSlug: 'feed-the-monster', langCode: 'en' }),
      entry({ engineSlug: 'word-garden', bookSlug: 'the-fox', langCode: 'en', userType: 'child' }),
      entry({ engineSlug: 'story-reader', bookSlug: 'lost-kite', langCode: 'en', pinnedVersion: 1, title: 'The Lost Kite' }),
    ],
    updatedAt: at(28),
    updatedBy: MOCK_EMAILS.user,
  },
  {
    id: 'mf-sw',
    type: 'language',
    name: 'Kiswahili',
    langCode: 'sw',
    displayName: 'Swahili',
    displayNameNative: 'Kiswahili',
    description: '',
    enabled: true,
    entries: [entry({ engineSlug: 'feed-the-monster', langCode: 'sw' })],
    updatedAt: at(12),
    updatedBy: MOCK_EMAILS.admin,
  },
  {
    id: 'mf-hindi-pilot',
    type: 'other',
    name: 'hindi-pilot',
    langCode: null,
    displayName: '',
    displayNameNative: '',
    description: 'Classroom pilot, Lucknow.',
    enabled: false,
    entries: [
      entry({ engineSlug: 'feed-the-monster', langCode: 'hi', channel: 'development' }),
      entry({ engineSlug: 'story-reader', bookSlug: 'lost-kite', langCode: 'hi', pinnedVersion: 3 }),
    ],
    updatedAt: at(26),
    updatedBy: MOCK_EMAILS.user,
  },
]

/** The English letters a–z, each with one sound and no files (contract v1). */
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz']

/**
 * Each letter's phoneme: an IPA-like label and its IPA (spec 013, research R15), so a sound reads like `c — /k/`. `c`
 * and `k` share `/k/`, as in English.
 */
const PHONEMES: Readonly<Record<string, { readonly label: string; readonly ipa: string }>> = {
  a: { label: '/a/', ipa: 'æ' }, b: { label: '/b/', ipa: 'b' }, c: { label: '/k/', ipa: 'k' }, d: { label: '/d/', ipa: 'd' },
  e: { label: '/e/', ipa: 'ɛ' }, f: { label: '/f/', ipa: 'f' }, g: { label: '/g/', ipa: 'ɡ' }, h: { label: '/h/', ipa: 'h' },
  i: { label: '/i/', ipa: 'ɪ' }, j: { label: '/dʒ/', ipa: 'dʒ' }, k: { label: '/k/', ipa: 'k' }, l: { label: '/l/', ipa: 'l' },
  m: { label: '/m/', ipa: 'm' }, n: { label: '/n/', ipa: 'n' }, o: { label: '/o/', ipa: 'ɒ' }, p: { label: '/p/', ipa: 'p' },
  q: { label: '/kw/', ipa: 'kw' }, r: { label: '/r/', ipa: 'r' }, s: { label: '/s/', ipa: 's' }, t: { label: '/t/', ipa: 't' },
  u: { label: '/u/', ipa: 'ʌ' }, v: { label: '/v/', ipa: 'v' }, w: { label: '/w/', ipa: 'w' }, x: { label: '/ks/', ipa: 'ks' },
  y: { label: '/j/', ipa: 'j' }, z: { label: '/z/', ipa: 'z' },
}

const phonemeOf = (letter: string) => PHONEMES[letter] ?? { label: `/${letter}/`, ipa: letter }

/** A seed UUID: a kind digit and a number (`10000000-0000-4000-8000-000000000003`), stable for tests and manual QA. */
export const seedUuid = (kind: number, n: number) => `${String(kind)}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const letterNumber = (letter: string) => LETTERS.indexOf(letter) + 1

/** English words built from the seeded letters, with their segments. */
const WORDS = ['cat', 'dog', 'map']
const WORD_GLOSSES: Readonly<Record<string, string>> = { cat: 'a small furry pet', dog: 'a loyal pet that barks', map: 'a drawing of a place' }
const WORD_TAGS: Readonly<Record<string, string[]>> = { cat: ['animal', 'pets'], dog: ['animal', 'pets'] }

/**
 * Seed ids (spec 013, research R15): UUIDs, as the API's are, so references to them pass the compiled schemas' id
 * pattern. Graphemes `1…`, phonemes `2…`, sounds `3…`, words `6…`, numbered by letter (a = 1) or word.
 */
export const seedIds = {
  grapheme: (letter: string) => seedUuid(1, letterNumber(letter)),
  /** The phoneme of a letter's sound (`c` and `k` share one). */
  phoneme: (letter: string) => seedUuid(2, letterNumber(letter === 'k' ? 'c' : letter)),
  sound: (letter: string) => seedUuid(3, letterNumber(letter)),
  word: (text: string) => seedUuid(6, WORDS.indexOf(text) + 1),
} as const

function lexicon(): Pick<MockDb, 'graphemes' | 'phonemes' | 'sounds' | 'words'> {
  const stamp = at(2)
  const graphemes: GraphemeRecord[] = LETTERS.map((letter) => ({
    id: seedIds.grapheme(letter),
    languageCode: 'en',
    text: letter,
    notes: '',
    image: null,
    createdAt: stamp,
    updatedAt: stamp,
  }))
  const phonemes: PhonemeRecord[] = LETTERS.filter((letter) => letter !== 'k').map((letter) => ({
    id: seedIds.phoneme(letter),
    languageCode: 'en',
    label: phonemeOf(letter).label,
    ipa: phonemeOf(letter).ipa,
    createdAt: stamp,
    updatedAt: stamp,
  }))
  const sounds: SoundRecord[] = LETTERS.map((letter) => ({
    id: seedIds.sound(letter),
    graphemeId: seedIds.grapheme(letter),
    phonemeId: seedIds.phoneme(letter),
    audio: null,
    sortOrder: 0,
    createdAt: stamp,
    updatedAt: stamp,
  }))
  const words: WordRecord[] = WORDS.map((text) => ({
    id: seedIds.word(text),
    languageCode: 'en',
    text,
    audio: null,
    gloss: WORD_GLOSSES[text] ?? null,
    tags: WORD_TAGS[text] ?? [],
    segments: [...text].map(seedIds.sound),
    createdAt: stamp,
    updatedAt: stamp,
  }))
  return { graphemes, phonemes, sounds, words }
}

/** English syllables and sentences of the language library (spec 016). */
function phrases(): Pick<MockDb, 'syllables' | 'sentences'> {
  const stamp = at(2)
  const syllables: SyllableRecord[] = ['ca', 'do', 'ma'].map((text, i) => ({
    id: seedUuid(7, i + 1),
    languageCode: 'en',
    text,
    audio: null,
    createdAt: stamp,
    updatedAt: stamp,
  }))
  const sentences: SentenceRecord[] = [
    ['The cat sat.', 'A short sentence about a cat.'],
    ['Where is the dog?', null],
  ].map(([text, gloss], i) => ({
    id: seedUuid(8, i + 1),
    languageCode: 'en',
    text: text ?? '',
    gloss: gloss ?? null,
    audio: null,
    createdAt: stamp,
    updatedAt: stamp,
  }))
  return { syllables, sentences }
}

/** Seed ids of the app management data (spec 008; spec 013 adds the legacy app and the schema versions). */
export const APP_SEED_IDS = {
  ftm: '40000000-0000-4000-8000-000000000001',
  ftmEnglishStarter: '50000000-0000-4000-8000-000000000001',
  wordGarden: '40000000-0000-4000-8000-000000000002',
  ftmRevision1: '70000000-0000-4000-8000-000000000001',
  ftmEnglishStarterVersion1: '80000000-0000-4000-8000-000000000001',
  ftmActivation1: '90000000-0000-4000-8000-000000000001',
} as const

/**
 * Word Garden's schema as the previous release stored it: `node` refers to itself, so the import gives a definition
 * with a cycle and the app needs an import (contract v5 §8.2; research R15). Used by `legacyApp` (tests; task T022 seeds
 * it).
 */
export const WORD_GARDEN_SCHEMA: JsonObject = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Word Garden content document',
  'x-schema-version': '1.4.0',
  type: 'object',
  required: ['tree'],
  additionalProperties: false,
  properties: { tree: { $ref: '#/$defs/node' } },
  $defs: {
    node: {
      type: 'object',
      required: ['word'],
      additionalProperties: false,
      properties: { word: { type: 'string', minLength: 1 }, child: { $ref: '#/$defs/node' } },
    },
  },
}

/** What the mock's import says about {@link WORD_GARDEN_SCHEMA} (checked equal by `seed.spec.ts`). */
export const WORD_GARDEN_PROBLEMS: Problem[] = [
  { code: 'DEFINITION_CYCLE', severity: 'error', message: 'The definition "node" uses itself (node → node): its depth would be unbounded.', path: '/tree/child', at: '/definitions/node/fields/1/node' },
]

/** An app whose stored schema could not be imported (`needs-import`), as the previous release left it. */
export function legacyApp(id: string, name: string, schema: JsonObject, problems: Problem[], stamp: string): AppRecord {
  const version = schema['x-schema-version']
  return {
    id,
    name,
    url: 'https://wg.example.org/',
    schema: structuredClone(schema),
    schemaVersion: typeof version === 'string' ? version : '',
    createdAt: stamp,
    updatedAt: stamp,
    createdBy: MOCK_EMAILS.admin,
    activeRevision: null,
    legacyProblems: structuredClone(problems),
  }
}

/** The FTM 2.1.0 import (`fixtures/ftm-definition.json`) as revision 1 of an app, active (contract v5 §8.1). */
function ftmRevision1(appId: string, id: string, createdAt: string): SchemaVersionRecord {
  const definition: Definition = decode(definitionDecoder, ftmDefinitionJson)
  const { compiled, publicSchema } = compileDefinition(definition)
  return {
    id,
    appId,
    revision: 1,
    schemaVersion: definition.schemaVersion,
    source: 'legacy',
    sourceUrl: null,
    createdAt,
    createdBy: 'system',
    definition,
    compiled,
    publicSchema,
    // The check gives exactly the guardrail warnings for this definition (contract §3.2), and no other problem.
    warnings: guardrails(definition).warnings,
    versionSuggestion: { latest: null, bump: 'initial', suggested: '1.0.0', breakingChanges: [], additiveChanges: [] },
  }
}

/**
 * Feed The Monster with its content schema 2.1.0 imported as revision 1 (active) and its English starter content pinned
 * to it. The app that needs an import (`WORD_GARDEN_SCHEMA`) is seeded with the other v5 apps (task T022).
 */
function appData(): Pick<MockDb, 'apps' | 'schemaVersions' | 'schemaActivations' | 'appContents' | 'contentVersions'> {
  const stamp = at(29)
  const revision1 = ftmRevision1(APP_SEED_IDS.ftm, APP_SEED_IDS.ftmRevision1, stamp)
  const app: AppRecord = {
    id: APP_SEED_IDS.ftm,
    name: 'Feed The Monster',
    url: 'http://localhost:5720/',
    schema: structuredClone(revision1.compiled),
    schemaVersion: revision1.schemaVersion,
    createdAt: stamp,
    updatedAt: stamp,
    createdBy: MOCK_EMAILS.admin,
    activeRevision: 1,
    legacyProblems: [],
  }
  const content: AppContentRecord = {
    id: APP_SEED_IDS.ftmEnglishStarter,
    appId: app.id,
    name: 'English – starter levels',
    langCode: 'en',
    schemaVersion: app.schemaVersion,
    data: structuredClone(ftmEnglishStarter),
    createdAt: stamp,
    updatedAt: stamp,
    createdBy: MOCK_EMAILS.user,
    updatedBy: MOCK_EMAILS.user,
    previousReleaseEdit: false,
  }
  // Its one version, for revision 1 (adopted from the stored document: FTM 2.1.0 has no references).
  const starterVersion: ContentVersionRecord = {
    id: APP_SEED_IDS.ftmEnglishStarterVersion1,
    contentId: content.id,
    schemaRevision: 1,
    source: 'adopted',
    basedOnVersionId: null,
    createdAt: stamp,
    createdBy: MOCK_EMAILS.user,
    data: structuredClone(ftmEnglishStarter),
    resolved: null,
    resolvedAt: null,
    references: [],
  }
  // Revision 1 was activated with the start-up import (contract v5 §8.1a).
  const activation = { id: APP_SEED_IDS.ftmActivation1, appId: app.id, revision: 1, schemaVersion: revision1.schemaVersion, previousRevision: null, activatedAt: stamp, activatedBy: 'system' }
  return { apps: [app], schemaVersions: [revision1], schemaActivations: [activation], appContents: [content], contentVersions: [starterVersion] }
}

export function defaultSeed(): MockDb {
  const seed: MockDb = {
    session: { configured: true, provider: 'mock', user: null },
    languages: [
      { code: 'en', displayName: 'English', displayNameNative: 'English', description: '', status: 'active', script: 'Latin', direction: 'ltr', createdAt: at(1) },
      { code: 'haitian-creole', displayName: 'Haitian Creole', displayNameNative: 'Kreyòl Ayisyen', description: '', status: 'active', script: 'Latin', direction: 'ltr', createdAt: at(1) },
      { code: 'hi', displayName: 'Hindi', displayNameNative: 'हिन्दी', description: 'Devanagari script', status: 'active', script: 'Latin', direction: 'ltr', createdAt: at(1) },
      { code: 'sw', displayName: 'Swahili', displayNameNative: 'Kiswahili', description: 'East Africa', status: 'active', script: 'Latin', direction: 'ltr', createdAt: at(1) },
      { code: 'zu', displayName: 'Zulu', displayNameNative: 'isiZulu', description: 'Planned for 2027', status: 'draft', script: 'Latin', direction: 'ltr', createdAt: at(29) },
      { code: 'bn', displayName: 'Bengali', displayNameNative: 'বাংলা', description: 'Pilot ended', status: 'retired', script: 'Bengali', direction: 'ltr', createdAt: at(2) },
    ],
    engineSlugs: ['feed-the-monster', 'number-hop', 'sight-words', 'story-reader', 'word-garden'],
    engines: [
      { slug: 'feed-the-monster', title: 'Feed The Monster', urlTemplate: 'https://ftm.example.org/?cr_lang={lang}', hasCoreLevel: false, orientation: 'portrait', cacheable: true },
      { slug: 'sight-words', title: 'Sight Words', urlTemplate: 'https://sw.example.org/?cr_lang={lang}', hasCoreLevel: false, orientation: 'auto', cacheable: false },
      { slug: 'story-reader', title: 'Story Reader', urlTemplate: 'https://reader.example.org/{book}/?cr_lang={lang}', hasCoreLevel: true, orientation: 'portrait', cacheable: true },
      { slug: 'word-garden', title: 'Word Garden', urlTemplate: 'https://wg.example.org/{book}/?cr_lang={lang}', hasCoreLevel: true, orientation: 'landscape', cacheable: true },
    ],
    cores: [
      { engineSlug: 'story-reader', slug: 'lost-kite', title: 'The Lost Kite' },
      { engineSlug: 'story-reader', slug: 'moon-song', title: null },
      { engineSlug: 'word-garden', slug: 'big-tree', title: 'The Big Tree' },
      { engineSlug: 'word-garden', slug: 'the-fox', title: 'The Fox' },
    ],
    items: ITEMS.map(item),
    manifests: [...MANIFESTS],
    users: [
      { id: '00000000-0000-4000-8000-000000000001', email: MOCK_EMAILS.admin, role: 'admin', autoAddManifest: 'mf-all-development', note: 'CMS owner', addedBy: null, createdAt: at(1) },
      { id: '00000000-0000-4000-8000-000000000002', email: MOCK_EMAILS.contributor, role: 'contributor', autoAddManifest: 'mf-all-development', note: 'Game studio', addedBy: MOCK_EMAILS.admin, createdAt: at(2) },
      { id: '00000000-0000-4000-8000-000000000003', email: MOCK_EMAILS.user, role: 'user', autoAddManifest: 'mf-all-development', note: 'Content editor', addedBy: MOCK_EMAILS.admin, createdAt: at(3) },
      { id: '00000000-0000-4000-8000-000000000004', email: 'reviewer@partner.org', role: 'user', autoAddManifest: 'mf-hindi-pilot', note: 'Reviewer', addedBy: MOCK_EMAILS.admin, createdAt: at(4) },
    ],
    removedUsers: [],
    tokens: [
      { id: 'tok-1', ownerEmail: MOCK_EMAILS.admin, name: 'release bot', permission: 'edit', last4: '9f3a', createdAt: at(10) },
      { id: 'tok-2', ownerEmail: MOCK_EMAILS.admin, name: 'nightly checks', permission: 'upload', last4: '1c07', createdAt: at(18) },
      { id: 'tok-3', ownerEmail: MOCK_EMAILS.user, name: 'laptop', permission: 'edit', last4: 'b2e4', createdAt: at(20) },
      { id: 'tok-4', ownerEmail: MOCK_EMAILS.contributor, name: 'wordgarden upload bot', permission: 'upload', last4: '77d1', createdAt: at(22) },
    ],
    delivery: {
      cmsRevision: 12,
      publicRevision: 10,
      lastPublishAt: '2026-09-27T09:00:00.000Z',
      publishStartedAt: null,
      publishingRevision: null,
      publishFinishedAt: '2026-09-27T09:00:00.000Z',
      rebuildStartedAt: null,
      rebuildFinishedAt: at(29),
      lastPublishResult: {
        ok: true,
        copied: 14,
        upToDate: 212,
        deleted: 2,
        total: 228,
        ms: 8400,
        error: null,
        cdnInvalidated: 16,
        cdnError: null,
      },
      lastRebuildResult: { ok: true, written: 6, skipped: 223, deleted: 0, total: 229, ms: 3100, errors: [] },
      publishFailure: null,
      publishError: null,
    },
    ...lexicon(),
    ...phrases(),
    // Git Issue #43: no UI text until the app's English file is imported.
    uiTexts: [],
    assetKeys: {},
    snapshots: [],
    ...appData(),
    // Spec 024: every app of every language starts automatic.
    languageAppOverrides: [],
    // Spec 021: revision 3 is live; revision 2 failed (failed attempts take numbers too).
    revisions: {
      list: [
        { number: 1, state: 'published', startedBy: MOCK_EMAILS.admin, startedAt: at(20), finishedAt: '2026-09-20T10:00:02.000Z', summary: { languageCount: 1, appCount: 1 }, warnings: [], rollbackOf: null, error: null },
        { number: 2, state: 'failed', startedBy: MOCK_EMAILS.user, startedAt: at(26), finishedAt: '2026-09-26T10:00:01.000Z', summary: null, warnings: [], rollbackOf: null, error: { code: 'MISSING_FILES', message: 'Files are missing. Re-upload the pack in the Library.' } },
        { number: 3, state: 'published', startedBy: MOCK_EMAILS.user, startedAt: at(27), finishedAt: '2026-09-27T10:00:02.000Z', summary: { languageCount: 2, appCount: 3 }, warnings: [], rollbackOf: null, error: null },
      ],
      // Spec 025: what revisions 1 and 3 made live; the current data adds apps to it, so the preview shows changes.
      files: {
        '1': [{ langCode: 'en', appId: 'feed-the-monster::en', title: 'Feed The Monster' }],
        '3': [
          { langCode: 'en', appId: 'feed-the-monster::en', title: 'Feed The Monster' },
          { langCode: 'en', appId: 'word-garden::en', title: 'Word Garden' },
          { langCode: 'sw', appId: 'feed-the-monster::sw', title: 'Feed The Monster' },
        ],
      },
      // T021: the versions they used (revision 1: Feed The Monster's engine v1 and English v1).
      itemIds: {
        '1': [itemId(0), itemId(2)],
        '3': ITEMS.flatMap((seed, index) => (seed.status === 'production' ? [itemId(index)] : [])),
      },
      preview: null,
      readFailures: { preview: null, list: null },
      running: null,
      nextFailure: null,
      nextReadFailure: null,
      nextWarnings: [],
      // Spec 023: revision 3 used the production items.
      liveItemIds: ITEMS.flatMap((seed, index) => (seed.status === 'production' ? [itemId(index)] : [])),
    },
    nextId: 100,
  }
  // Spec 013: the references preview and the legacy app (research R15).
  addSchemaBuilderDemo(seed, at)
  return seed
}
