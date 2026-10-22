import type { Channel, ItemKind, Manifest, ManifestEntry } from '../types'
import type { AppContentRecord, AppRecord, GraphemeRecord, ItemRecord, MockDb, PhonemeRecord, SoundRecord, WordRecord } from './db'
// Copies kept in this project (spec 008, research R9): ftm-cms/content-schema.json (commit 6e50ea5d, schema 2.0.0) and
// FeedTheMonsterJS/lang/english/ftm_english.json with every top-level field and only Levels[0..2].
import ftmEnglishStarter from './fixtures/ftm-english-starter.json'
import ftmContentSchema from './fixtures/ftm-content-schema.json'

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

function item(seed: ItemSeed, index: number): ItemRecord {
  const promoted = seed.status === 'production'
  return {
    id: `item-${String(index + 1).padStart(3, '0')}`,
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
    segments: [...text].map(seedIds.sound),
    createdAt: stamp,
    updatedAt: stamp,
  }))
  return { graphemes, phonemes, sounds, words }
}

/** Seed ids of the app management data (spec 008). */
export const APP_SEED_IDS = { ftm: '40000000-0000-4000-8000-000000000001', ftmEnglishStarter: '50000000-0000-4000-8000-000000000001' } as const

/** Feed The Monster with its content schema 2.1.0 (ftm-cms 702627c9), and its English starter content (the contract's seed). */
function appData(): Pick<MockDb, 'apps' | 'appContents'> {
  const stamp = at(29)
  const app: AppRecord = {
    id: APP_SEED_IDS.ftm,
    name: 'Feed The Monster',
    url: 'http://localhost:8080/',
    schema: structuredClone(ftmContentSchema),
    schemaVersion: ftmContentSchema['x-schema-version'],
    schemaFetchedAt: null,
    createdAt: stamp,
    updatedAt: stamp,
    createdBy: MOCK_EMAILS.admin,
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
  }
  return { apps: [app], appContents: [content] }
}

export function defaultSeed(): MockDb {
  return {
    session: { configured: true, provider: 'mock', user: null },
    languages: [
      { code: 'en', displayName: 'English', displayNameNative: 'English', description: '', createdAt: at(1) },
      { code: 'haitian-creole', displayName: 'Haitian Creole', displayNameNative: 'Kreyòl Ayisyen', description: '', createdAt: at(1) },
      { code: 'hi', displayName: 'Hindi', displayNameNative: 'हिन्दी', description: 'Devanagari script', createdAt: at(1) },
      { code: 'sw', displayName: 'Swahili', displayNameNative: 'Kiswahili', description: 'East Africa', createdAt: at(1) },
      { code: 'zu', displayName: 'Zulu', displayNameNative: 'isiZulu', description: 'Planned for 2027', createdAt: at(29) },
    ],
    engineSlugs: ['feed-the-monster', 'number-hop', 'sight-words', 'story-reader', 'word-garden'],
    engines: [
      { slug: 'feed-the-monster', title: 'Feed The Monster', urlTemplate: 'https://ftm.example.org/?cr_lang={lang}', hasCoreLevel: false, orientation: 'portrait' },
      { slug: 'sight-words', title: 'Sight Words', urlTemplate: 'https://sw.example.org/?cr_lang={lang}', hasCoreLevel: false, orientation: 'auto' },
      { slug: 'story-reader', title: 'Story Reader', urlTemplate: 'https://reader.example.org/{book}/?cr_lang={lang}', hasCoreLevel: true, orientation: 'portrait' },
      { slug: 'word-garden', title: 'Word Garden', urlTemplate: 'https://wg.example.org/{book}/?cr_lang={lang}', hasCoreLevel: true, orientation: 'landscape' },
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
      { email: MOCK_EMAILS.admin, role: 'admin', autoAddManifest: 'mf-all-development', note: 'CMS owner', addedBy: null },
      { email: MOCK_EMAILS.contributor, role: 'contributor', autoAddManifest: 'mf-all-development', note: 'Game studio', addedBy: MOCK_EMAILS.admin },
      { email: MOCK_EMAILS.user, role: 'user', autoAddManifest: 'mf-all-development', note: 'Content editor', addedBy: MOCK_EMAILS.admin },
      { email: 'reviewer@partner.org', role: 'user', autoAddManifest: 'mf-hindi-pilot', note: 'Reviewer', addedBy: MOCK_EMAILS.admin },
    ],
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
    ...appData(),
    nextId: 100,
  }
}
