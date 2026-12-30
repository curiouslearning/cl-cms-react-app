import { decode } from '../http/decode'
import { definition as definitionDecoder } from '../http/schemaDto'
import type { Definition, ItemKind, JsonObject, Problem, ReviewState } from '../types'
import { tokenExpiry, type Channel } from './db'
import type {
  AppContentRecord,
  AppRecord,
  ContentDraftRecord,
  ContentVersionRecord,
  GraphemeRecord,
  ItemRecord,
  MediaDraftRecord,
  MockDb,
  PhonemeRecord,
  ReviewAssignmentRecord,
  ReviewRecord,
  SchemaVersionRecord,
  SoundRecord,
  SentenceRecord,
  StoredFile,
  SyllableRecord,
  WordRecord,
} from './db'
import ftmDefinitionJson from './fixtures/ftm-definition.json'
import { compileDefinition } from './schema/compile'
import { guardrails } from './schema/guardrails'
import { addSchemaBuilderDemo } from './seedApps'
import { auditEntries } from './seedAuditLog'
// Copy kept in this project (spec 008, research R9): FeedTheMonsterJS/lang/english/ftm_english.json with every
// top-level field and only Levels[0..2]. The app's schema is the import of fixtures/ftm-content-schema.json (spec 013).
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'

/** Mock "now" used by the seed. */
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
  }
}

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
/** `kind` is one hexadecimal digit, so the id stays a UUID. */
export const seedUuid = (kind: number | 'b' | 'c', n: number) => `${String(kind)}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`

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
  /** Git Issue 83: the seeded media draft, a recording of "map" an AI client sent. */
  mediaDraft: seedUuid(9, 1),
  /** Git Issue 62: the seeded review that is late, an editor's. */
  reviewAssignment: seedUuid('b', 1),
  /** Git Issue 58: the first game's engine, which the live revision sends in two languages. */
  publishedVersion: itemId(0),
} as const

/** A short silent WAV (8 kHz, 8-bit, mono, 0.05 s) as a `data:` URL: the seeded draft's recording. */
function silentWav(): StoredFile {
  const samples = 400
  const bytes = new Uint8Array(44 + samples)
  const view = new DataView(bytes.buffer)
  const ascii = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + samples, true)
  ascii(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 8000, true)
  view.setUint32(28, 8000, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  ascii(36, 'data')
  view.setUint32(40, samples, true)
  bytes.fill(0x80, 44)
  return { dataUrl: `data:audio/wav;base64,${btoa(String.fromCharCode(...bytes))}`, type: 'audio/wav' }
}

/**
 * Git Issue 83: one pending media draft, so a person can see what an AI client's recording looks like before anyone
 * accepts it: the word "map" (which has no recording yet) with a recording sent through an editor's token.
 */
function mediaDrafts(): MediaDraftRecord[] {
  return [
    {
      id: seedIds.mediaDraft,
      assetId: seedIds.word('map'),
      assetType: 'word',
      field: 'audio',
      soundId: null,
      file: silentWav(),
      bytes: 444,
      status: 'pending',
      createdAt: at(25),
      createdBy: MOCK_EMAILS.user,
      reviewedBy: null,
      reviewedAt: null,
      note: 'First try, read slowly',
    },
  ]
}

/**
 * Git Issue 40: the letters a, b, c and d in the states a person can meet: reviewed, checked by an AI client, a problem,
 * and reviewed before its text last changed. Every other item is not reviewed.
 */
function reviews(): ReviewRecord[] {
  const entry = (n: number, letter: string, state: ReviewState, rest: Partial<ReviewRecord> = {}): ReviewRecord => ({
    id: seedUuid(10, n),
    assetId: seedIds.grapheme(letter),
    audioVersionId: null,
    state,
    comment: null,
    via: 'session',
    createdAt: at(20 + n),
    createdBy: MOCK_EMAILS.user,
    content: null,
    ...rest,
  })
  return [
    entry(1, 'a', 'aiChecked', { via: 'bearer' }),
    entry(2, 'a', 'nativeReviewed', { comment: 'Checked with a teacher' }),
    entry(3, 'b', 'aiChecked', { via: 'bearer' }),
    entry(4, 'c', 'problemFound', { comment: 'The picture shows a K' }),
    entry(5, 'd', 'nativeReviewed', { content: '' }),
  ]
}

/** Git Issue 62: an editor's late review of three letters, one of them checked, and an admin's finished one of a word. */
function reviewAssignments(): ReviewAssignmentRecord[] {
  const letter = (n: number, text: string, answer: Partial<ReviewAssignmentRecord['checks'][number]> = {}): ReviewAssignmentRecord['checks'][number] => ({
    id: seedUuid('c', n),
    assetId: seedIds.grapheme(text),
    type: 'grapheme',
    text,
    subject: 'text',
    soundId: null,
    verdict: null,
    comment: null,
    answeredAt: null,
    answeredBy: null,
    ...answer,
  })
  const made = { language: 'en', checklist: 'text', cancelled: false, createdBy: MOCK_EMAILS.admin } as const
  return [
    {
      ...made,
      id: seedIds.reviewAssignment,
      title: 'English letters 1–3',
      reviewerId: '00000000-0000-4000-8000-000000000003',
      dueOn: '2026-09-28',
      createdAt: at(20),
      checks: [letter(1, 'a', { verdict: 'ok', answeredAt: at(22), answeredBy: MOCK_EMAILS.user }), letter(2, 'b'), letter(3, 'c')],
    },
    {
      ...made,
      id: seedUuid('b', 2),
      title: 'English words 1–1',
      reviewerId: '00000000-0000-4000-8000-000000000001',
      dueOn: '2026-09-25',
      createdAt: at(18),
      checks: [{ ...letter(4, 'cat', { verdict: 'problem', comment: 'The meaning is of another cat', answeredAt: at(19), answeredBy: MOCK_EMAILS.admin }), assetId: seedIds.word('cat'), type: 'word' }],
    },
  ]
}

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
  /** Git Issue 120: an AI client's pending draft of the English starter, and a Swahili document it proposed. */
  ftmEnglishStarterDraft: '80000000-0000-4000-8000-0000000001d1',
  ftmProposed: '50000000-0000-4000-8000-0000000001d2',
  ftmProposedDraft: '80000000-0000-4000-8000-0000000001d3',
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

/** The default seed with no app linked to an engine, for tests of linking (its schema proposal is then ignored, as the API does). */
export function unlinkedSeed(): MockDb {
  const seed = defaultSeed()
  for (const app of seed.apps) app.engineSlug = null
  return seed
}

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
function appData(): Pick<MockDb, 'apps' | 'schemaVersions' | 'schemaActivations' | 'schemaProposals' | 'appContents' | 'contentVersions' | 'contentDrafts'> {
  const stamp = at(29)
  const revision1 = ftmRevision1(APP_SEED_IDS.ftm, APP_SEED_IDS.ftmRevision1, stamp)
  const app: AppRecord = {
    id: APP_SEED_IDS.ftm,
    engineSlug: 'feed-the-monster',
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
  // Git Issue 120: what an AI client wrote with the editor's token, as the API stores a token's writes (the mock has no
  // bearer caller, so sample data has them only from here): a pending draft of the starter for the active revision, and
  // a proposed Swahili document (its first draft, no content record).
  const draftOf = (id: string, contentId: string, title: string): ContentDraftRecord => ({
    id,
    contentId,
    schemaRevision: 1,
    source: 'editor',
    basedOnVersionId: null,
    createdAt: at(30),
    createdBy: MOCK_EMAILS.user,
    data: { ...structuredClone(ftmEnglishStarter), title },
    resolved: null,
    resolvedAt: null,
    references: [],
    status: 'pending',
  })
  const contentDrafts: ContentDraftRecord[] = [
    draftOf(APP_SEED_IDS.ftmEnglishStarterDraft, content.id, 'Feed the Monster (AI suggestion)'),
    { ...draftOf(APP_SEED_IDS.ftmProposedDraft, APP_SEED_IDS.ftmProposed, 'Feed the Monster (Kiswahili, proposed by AI)'), appId: app.id, name: 'Swahili – proposed by AI', langCode: 'sw' },
  ]
  // Git Issue 119: the newest engine upload proposed the same schema at 2.2.0 (the mock opens no ZIP; this shows the screen).
  const engineUpload = ITEMS.reduce((found, s, index) => (s.kind === 'engine' && s.engineSlug === 'feed-the-monster' ? index : found), -1)
  const proposal = {
    appId: app.id,
    contentItemId: itemId(engineUpload),
    engineSlug: 'feed-the-monster',
    definition: { ...structuredClone(revision1.definition), schemaVersion: '2.2.0' },
    warnings: [],
    uploadedBy: MOCK_EMAILS.user,
    createdAt: at(28),
  }
  return { apps: [app], schemaVersions: [revision1], schemaActivations: [activation], schemaProposals: [proposal], appContents: [content], contentVersions: [starterVersion], contentDrafts }
}

/**
 * The default seed without Feed The Monster's AI drafts (Git Issue 120): for specs about a content, a list or an empty
 * app that the seeded draft and proposed document are not part of.
 */
export function seedWithoutFtmDrafts(): MockDb {
  const seed = defaultSeed()
  const ftmDrafts = new Set<string>([APP_SEED_IDS.ftmEnglishStarterDraft, APP_SEED_IDS.ftmProposedDraft])
  seed.contentDrafts = seed.contentDrafts.filter((d) => !ftmDrafts.has(d.id))
  return seed
}

export function defaultSeed(): MockDb {
  const seed: MockDb = {
    session: { configured: true, provider: 'mock', user: null },
    reviewersEnabled: true,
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
    users: [
      { id: '00000000-0000-4000-8000-000000000001', email: MOCK_EMAILS.admin, role: 'admin', note: 'CMS owner', addedBy: null, createdAt: at(1), status: 'active', deactivatedAt: null, reviewLanguages: [] },
      { id: '00000000-0000-4000-8000-000000000002', email: MOCK_EMAILS.contributor, role: 'contributor', note: 'Game studio', addedBy: MOCK_EMAILS.admin, createdAt: at(2), status: 'active', deactivatedAt: null, reviewLanguages: [] },
      { id: '00000000-0000-4000-8000-000000000003', email: MOCK_EMAILS.user, role: 'user', note: 'Content editor', addedBy: MOCK_EMAILS.admin, createdAt: at(3), status: 'active', deactivatedAt: null, reviewLanguages: [] },
      { id: '00000000-0000-4000-8000-000000000004', email: 'reviewer@partner.org', role: 'user', note: 'Reviewer', addedBy: MOCK_EMAILS.admin, createdAt: at(4), status: 'active', deactivatedAt: null, reviewLanguages: [] },
    ],
    // Git Issue 117: one deactivated user, so the Users page shows both states.
    removedUsers: [
      { id: '00000000-0000-4000-8000-000000000005', email: 'former@partner.org', role: 'user', note: 'Former reviewer', addedBy: MOCK_EMAILS.admin, createdAt: at(5), status: 'deactivated', deactivatedAt: at(9), reviewLanguages: [] },
    ],
    tokens: [
      { id: 'tok-1', ownerEmail: MOCK_EMAILS.admin, name: 'release bot', permission: 'edit', last4: '9f3a', createdAt: at(10), expiresAt: tokenExpiry(at(10)) },
      { id: 'tok-2', ownerEmail: MOCK_EMAILS.admin, name: 'nightly checks', permission: 'upload', last4: '1c07', createdAt: at(18), expiresAt: tokenExpiry(at(18)) },
      { id: 'tok-3', ownerEmail: MOCK_EMAILS.user, name: 'laptop', permission: 'edit', last4: 'b2e4', createdAt: at(20), expiresAt: tokenExpiry(at(20)) },
      { id: 'tok-4', ownerEmail: MOCK_EMAILS.contributor, name: 'wordgarden upload bot', permission: 'upload', last4: '77d1', createdAt: at(22), expiresAt: tokenExpiry(at(22)) },
    ],
    ...lexicon(),
    ...phrases(),
    mediaDrafts: mediaDrafts(),
    audioVersions: [],
    reviews: reviews(),
    // Git Issue #43: no UI text until the app's English file is imported.
    uiTexts: [],
    assetKeys: {},
    snapshots: [],
    ...appData(),
    // Spec 024: every app of every language starts automatic.
    languageAppOverrides: [],
    auditEntries: auditEntries(),
    // Git Issue 123: none stored; the first manifests read makes each language's, as the API's start-up step does.
    gameManifests: [],
    // Git Issue 65: one open group and one closed; neither lists a manifest, as the seed has language manifests only.
    groups: [
      {
        id: '91000000-0000-4000-8000-000000000001',
        code: 'pilot-north',
        name: 'Pilot schools, north',
        description: 'Ten schools, first term.',
        status: 'open',
        version: 1,
        manifests: [],
        createdAt: at(22),
        createdBy: MOCK_EMAILS.user,
        updatedAt: at(22),
        updatedBy: MOCK_EMAILS.user,
      },
      {
        id: '91000000-0000-4000-8000-000000000002',
        code: 'reading-2025',
        name: 'Reading trial 2025',
        description: '',
        status: 'closed',
        version: 2,
        manifests: [],
        createdAt: at(1),
        createdBy: MOCK_EMAILS.admin,
        updatedAt: at(24),
        updatedBy: MOCK_EMAILS.admin,
      },
    ],
    // Git Issue 62: one late and one done.
    reviewAssignments: reviewAssignments(),
    // Git Issue 122: sample data in the three states. Haitian Creole was promoted to QA (the next Publish adds it);
    // Hindi and Zulu came after states, so they are in Development; the others shipped before and are Production.
    manifestChangeOver: { 'haitian-creole': 'qa', hi: 'development', zu: 'development' },
    // Spec 021: revision 3 is live; revision 2 failed (failed attempts take numbers too).
    revisions: {
      list: [
        { number: 1, state: 'published', startedBy: MOCK_EMAILS.admin, startedAt: at(20), finishedAt: '2026-09-20T10:00:02.000Z', summary: { languageCount: 1, appCount: 1 }, warnings: [], rollbackOf: null, error: null },
        { number: 2, state: 'failed', startedBy: MOCK_EMAILS.user, startedAt: at(26), finishedAt: '2026-09-26T10:00:01.000Z', summary: null, warnings: [], rollbackOf: null, error: { code: 'MISSING_FILES', message: 'Files are missing. Re-upload the pack in the Library.' } },
        { number: 3, state: 'published', startedBy: MOCK_EMAILS.user, startedAt: at(27), finishedAt: '2026-09-27T10:00:02.000Z', summary: { languageCount: 2, appCount: 3 }, warnings: [], rollbackOf: null, error: null },
      ],
      // Spec 025: what revisions 1 and 3 made live; the current data adds apps to it, so the preview shows changes.
      files: {
        '1': [{ langCode: 'en', appId: 'feed-the-monster::en', title: 'Feed The Monster', itemIds: [itemId(0), itemId(2)] }],
        '3': [
          { langCode: 'en', appId: 'feed-the-monster::en', title: 'Feed The Monster', itemIds: [itemId(0), itemId(2)] },
          // A book game's app id names its book, as the API's (Git Issue 148: the mock now publishes those ids).
          { langCode: 'en', appId: 'word-garden:the-fox::en', title: 'The Fox', itemIds: [itemId(7), itemId(8), itemId(10)] },
          { langCode: 'sw', appId: 'feed-the-monster::sw', title: 'Feed The Monster', itemIds: [itemId(0), itemId(4)] },
        ],
      },
      // T021: the versions they used (revision 1: Feed The Monster's engine v1 and English v1).
      itemIds: {
        '1': [itemId(0), itemId(2)],
        '3': ITEMS.flatMap((seed, index) => (seed.status === 'production' ? [itemId(index)] : [])),
      },
      provenance: {},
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
