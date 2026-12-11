import * as fx from '@/test/contractFixtures'

import { decode, DecodeError, type Decoder } from './decode'
import * as dto from './dto'

describe('contract DTO decoders', () => {
  it('reads a session: provider, configured = Google, and the user only when authenticated', () => {
    expect(decode(dto.sessionAnswer, fx.signedInJson)).toEqual({
      provider: 'mock',
      firebase: null,
      info: {
        configured: false,
        user: { email: 'editor@curiouslearning.org', name: 'Ed Itor', picture: null, role: 'user' },
      },
    })
    expect(decode(dto.sessionAnswer, fx.firebaseSignedOutJson)).toEqual({
      provider: 'firebase',
      firebase: fx.firebaseConfigJson,
      info: { configured: true, user: null },
    })
    // A user present but not authenticated is still signed out.
    expect(decode(dto.sessionAnswer, { authenticated: false, provider: 'mock', user: fx.sessionUserJson }).info.user).toBeNull()
  })

  it('reads the Firebase settings of a common project, with its tenant (spec 010)', () => {
    const answer = decode(dto.sessionAnswer, { ...fx.firebaseSignedInJson, firebase: { ...fx.firebaseConfigJson, tenantId: 'cms-x1' } })
    expect(answer.firebase).toEqual({ ...fx.firebaseConfigJson, tenantId: 'cms-x1' })
    expect(answer.info.user?.email).toBe('editor@curiouslearning.org')
  })

  it('ignores Firebase settings when the provider is mock (spec 010)', () => {
    expect(decode(dto.sessionAnswer, { ...fx.signedOutJson, firebase: 'junk' }).firebase).toBeNull()
  })

  it.each([
    ['missing', undefined, '$.firebase'],
    ['without a project', { ...fx.firebaseConfigJson, projectId: undefined }, '$.firebase.projectId'],
    ['with a numeric tenant', { ...fx.firebaseConfigJson, tenantId: 7 }, '$.firebase.tenantId'],
    ['with an empty API key (T014)', { ...fx.firebaseConfigJson, apiKey: '' }, '$.firebase.apiKey'],
    ['with a blank auth domain (T014)', { ...fx.firebaseConfigJson, authDomain: '  ' }, '$.firebase.authDomain'],
    ['with an empty project (T014)', { ...fx.firebaseConfigJson, projectId: '' }, '$.firebase.projectId'],
    ['with an empty tenant (T014)', { ...fx.firebaseConfigJson, tenantId: '' }, '$.firebase.tenantId'],
  ])('rejects a firebase session whose settings are %s (FR-011)', (_name, firebase, path) => {
    expect(() => decode(dto.sessionAnswer, { ...fx.firebaseSignedOutJson, firebase })).toThrow(path)
  })

  it('rejects the retired google provider', () => {
    expect(() => decode(dto.sessionAnswer, { ...fx.signedOutJson, provider: 'google' })).toThrow(DecodeError)
  })

  it('normalizes unknown roles and orientations as spec 001 does', () => {
    const answer = decode(dto.sessionAnswer, { ...fx.signedInJson, user: { ...fx.sessionUserJson, role: 'owner' } })
    expect(answer.info.user?.role).toBe('contributor')
    expect(decode(dto.engine, { ...fx.engineJson, orientation: 'diagonal' }).orientation).toBe('portrait')
  })

  it.each<[string, Decoder<unknown>, unknown, string]>([
    ['a session user without a role', dto.sessionAnswer, { ...fx.signedInJson, user: { email: 'a@b.org', name: null, picture: null } }, '$.user.role'],
    ['a role that is not a string', dto.allowedUser, { ...fx.userJson, role: 3 }, '$.role'],
    ['an engine without an orientation', dto.engine, { ...fx.engineJson, orientation: undefined }, '$.orientation'],
    ['a content item without a status', dto.inventoryItem, { ...fx.contentItemJson, status: undefined }, '$.status'],
    ['a channel that is not a string', dto.inventoryItem, { ...fx.contentItemJson, status: true }, '$.status'],
    ['a manifest entry without a user type field', dto.manifestDetail, { ...fx.manifestJson, entries: [{ ...fx.manifestEntryJson, userType: undefined }] }, '$.entries[0].userType'],
  ])('rejects %s instead of guessing a default (FR-006)', (_, decoder, json, path) => {
    expect(() => decode(decoder, json)).toThrow(DecodeError)
    expect(() => decode(decoder, json)).toThrow(path)
  })

  it('still normalizes an unknown channel string to production, as spec 001 does', () => {
    expect(decode(dto.inventoryItem, { ...fx.contentItemJson, status: 'staging' }).status).toBe('production')
  })

  it('reads languages with and without the games counts', () => {
    const language = {
      code: 'sw',
      displayName: 'Swahili',
      displayNameNative: 'Kiswahili',
      description: 'East Africa',
      status: 'active',
      allowedTransitions: ['draft', 'retired'],
      script: 'Latin',
      direction: 'ltr',
      counts: { graphemes: 30, phonemes: 28, words: 512, sentences: 12 },
    }
    expect(decode(dto.languageWithCounts, fx.languageJson)).toEqual({ ...language, gamesInProduction: 2, gamesInDevelopment: 1 })
    expect(decode(dto.language, fx.languageJson)).toEqual(language)
  })

  it('defaults missing completeness counts to 0 and rejects an unknown status, script or direction', () => {
    expect(decode(dto.language, { ...fx.languageJson, counts: { words: 4 } }).counts).toEqual({
      graphemes: 0,
      phonemes: 0,
      words: 4,
      sentences: 0,
    })
    expect(() => decode(dto.language, { ...fx.languageJson, status: 'archived' })).toThrow('$.status')
    expect(() => decode(dto.language, { ...fx.languageJson, script: 'Cyrillic' })).toThrow('$.script')
    expect(() => decode(dto.language, { ...fx.languageJson, direction: 'ttb' })).toThrow('$.direction')
  })

  it('reads engines, content items, references and demotion cascades', () => {
    expect(decode(dto.engine, fx.engineJson)).toEqual({
      slug: 'wordgarden',
      title: 'Word Garden',
      urlTemplate: 'https://games.example.org/wordgarden/{lang}',
      hasCoreLevel: false,
      orientation: 'landscape',
      cacheable: true,
    })
    expect(decode(dto.inventoryItem, fx.contentItemJson)).toEqual({
      id: fx.contentItemJson.id,
      kind: 'lang',
      engineSlug: 'wordgarden',
      engineTitle: 'Word Garden',
      engineHasCoreLevel: false,
      bookSlug: null,
      bookTitle: null,
      langCode: 'sw',
      languageDisplayName: 'Swahili',
      version: 3,
      status: 'development',
      size: 2048,
      hasIcon: true,
      versionNotes: 'Fix audio',
      createdAt: fx.T,
    })
    expect(decode(dto.demotionCascade, { dryRun: true, item: fx.contentItemJson, cascaded: [fx.contentItemJson] })).toEqual([
      { id: fx.contentItemJson.id, kind: 'lang', engineSlug: 'wordgarden', bookSlug: null, langCode: 'sw', version: 3 },
    ])
  })

  it('reads slug reservations', () => {
    expect(decode(dto.reservedEngine, fx.reservedEngineJson)).toEqual({
      slug: 'wordgarden',
      initialized: true,
      engine: decode(dto.engine, fx.engineJson),
    })
    expect(decode(dto.reservedEngine, { ...fx.reservedEngineJson, initialized: false, engine: null }).engine).toBeNull()
    expect(decode(dto.reservedCore, fx.coreSlugJson)).toEqual({ engineSlug: 'storybook', slug: 'the-lion' })
  })

  it('reads manifest summaries and details, keeping the public URL apart and dropping resolved.entry', () => {
    expect(decode(dto.manifestSummary, fx.manifestSummaryJson)).toEqual({
      publicUrl: fx.manifestSummaryJson.publicUrl,
      value: {
        id: fx.manifestSummaryJson.id,
        type: 'language',
        name: 'Swahili',
        langCode: 'sw',
        enabled: true,
        devOnly: false,
        entryCount: 1,
        devEntryCount: 0,
        brokenEntryCount: 0,
        updatedAt: fx.T,
        updatedBy: 'editor@curiouslearning.org',
      },
    })
    const detail = decode(dto.manifestDetail, fx.manifestJson)
    expect(detail.publicUrl).toBe(fx.manifestSummaryJson.publicUrl)
    expect(detail.value.manifest).toEqual({
      id: fx.manifestSummaryJson.id,
      type: 'language',
      name: 'Swahili',
      langCode: 'sw',
      displayName: 'Swahili',
      displayNameNative: 'Kiswahili',
      description: '',
      enabled: true,
      entries: [fx.manifestEntryJson],
      updatedAt: fx.T,
      updatedBy: 'editor@curiouslearning.org',
    })
    expect(detail.value.resolved).toEqual([
      {
        valid: true,
        development: false,
        problems: [],
        title: 'Word Garden',
        packs: [{ name: 'lang-sw', itemId: fx.contentItemJson.id, version: 3, size: 2048, status: 'production' }],
      },
    ])
    expect(decode(dto.validation, { resolved: [fx.resolvedEntryJson], brokenCount: 0, devCount: 0 })).toEqual(
      detail.value.resolved,
    )
  })

  it('keeps an unknown free-text user type in a manifest entry as it is, so saving does not erase it', () => {
    const json = { ...fx.manifestJson, entries: [{ ...fx.manifestEntryJson, userType: 'teacher' }] }
    expect(decode(dto.manifestDetail, json).value.manifest.entries[0]?.userType).toBe('teacher')
  })

  it('reads the delivery status and the changes field for field', () => {
    expect(decode(dto.deliveryStatus, fx.deliveryStatusJson)).toEqual(fx.deliveryStatusJson)
    const changes = decode(dto.staticChanges, fx.changesJson)
    expect(changes.since).toBe(fx.T)
    // The manifest id the contract adds is dropped.
    expect(changes.changes?.manifests[0]).toEqual({
      name: 'Swahili',
      type: 'language',
      langCode: 'sw',
      updatedAt: fx.T,
      updatedBy: null,
    })
    expect(decode(dto.staticChanges, { since: null, changes: null })).toEqual({ since: null, changes: null })
  })

  it('reads tokens, splitting a created token into its value and record', () => {
    expect(decode(dto.mcpToken, fx.tokenJson)).toEqual(fx.tokenJson)
    expect(decode(dto.createdToken, fx.createdTokenJson)).toEqual({ token: fx.createdTokenJson.token, record: fx.tokenJson })
  })

  it('reads allowed users with their stable id (spec 047)', () => {
    expect(decode(dto.allowedUser, fx.userJson)).toEqual({
      id: fx.userJson.id,
      email: 'contributor@curiouslearning.org',
      role: 'contributor',
      autoAddManifest: fx.manifestSummaryJson.id,
      note: null,
      addedBy: 'admin@curiouslearning.org',
      createdAt: fx.T,
    })
  })

  it.each<[string, Decoder<unknown>, unknown, string]>([
    ['a user without a stable id (spec 047)', dto.allowedUser, { ...fx.userJson, id: undefined }, '$.id'],
    ['a session with an unknown provider', dto.sessionAnswer, { ...fx.signedOutJson, provider: 'saml' }, '$.provider'],
    ['a content item of an unknown kind', dto.inventoryItem, { ...fx.contentItemJson, kind: 'video' }, '$.kind'],
    ['a language without counts', dto.languageWithCounts, { code: 'sw', displayName: 'Swahili' }, '$.displayNameNative'],
    ['a manifest without entries', dto.manifestDetail, fx.manifestSummaryJson, '$.entries'],
    ['a status with an unknown rebuild state', dto.deliveryStatus, { ...fx.deliveryStatusJson, rebuild: { ...fx.deliveryStatusJson.rebuild, state: 'sleeping' } }, '$.rebuild.state'],
    ['a phoneme without a label', dto.phoneme, { ...fx.phonemeJson, label: undefined }, '$.label'],
    ['a phoneme whose IPA is missing (it is null, not absent)', dto.phoneme, { ...fx.phonemeJson, ipa: undefined }, '$.ipa'],
    ['a sound without its audio flag', dto.sound, { ...fx.soundJson, hasAudio: undefined }, '$.hasAudio'],
    ['a sound whose public audio link is not text', dto.sound, { ...fx.soundJson, publicAudioUrl: 7 }, '$.publicAudioUrl'],
    ['a word whose public audio link is not text', dto.word, { ...fx.wordJson, publicAudioUrl: false }, '$.publicAudioUrl'],
    ['a sound whose phoneme has no id', dto.sound, { ...fx.soundJson, phoneme: { label: '/k/', ipa: null } }, '$.phoneme.id'],
    ['a grapheme without sounds', dto.grapheme, { ...fx.graphemeJson, sounds: undefined }, '$.sounds'],
    ['a grapheme whose image flag is not a boolean', dto.grapheme, { ...fx.graphemeJson, hasImage: 'no' }, '$.hasImage'],
    ['a word segment without a position', dto.word, { ...fx.wordJson, segments: [{ sound: { ...fx.soundJson, graphemeText: 'c' } }] }, '$.segments[0].position'],
  ])('rejects %s', (_, decoder, json, path) => {
    expect(() => decode(decoder, json)).toThrow(DecodeError)
    expect(() => decode(decoder, json)).toThrow(path)
  })

  it('reads graphemes, sounds, phonemes and words (spec 007), dropping fields the SPA does not use', () => {
    expect(decode(dto.phoneme, fx.phonemeJson)).toEqual({ id: fx.phonemeJson.id, languageCode: 'en', label: '/k/', ipa: 'k' })
    const sound = decode(dto.sound, fx.soundJson)
    expect(sound).toEqual({
      id: fx.soundJson.id,
      graphemeId: fx.graphemeJson.id,
      phoneme: { id: fx.phonemeJson.id, label: '/k/', ipa: 'k' },
      hasAudio: true,
      sortOrder: 0,
      publicAudioUrl: fx.soundJson.publicAudioUrl,
    })
    expect(decode(dto.grapheme, fx.graphemeJson)).toEqual({
      id: fx.graphemeJson.id,
      languageCode: 'en',
      text: 'c',
      notes: 'hard and soft',
      hasImage: false,
      sounds: [sound],
      createdAt: fx.T,
      updatedAt: fx.T,
    })
    expect(decode(dto.word, fx.wordJson).segments).toEqual([{ position: 0, sound: { ...sound, graphemeText: 'c' } }])
    expect(decode(dto.word, fx.wordJson).publicAudioUrl).toBeNull()
  })

  it('reads a word without gloss and tags (a server that predates them) as no gloss and no tags, and decodes them when sent', () => {
    const { gloss: _g, tags: _t, ...oldWord } = fx.wordJson
    expect(decode(dto.word, oldWord)).toMatchObject({ gloss: null, tags: [] })
    expect(decode(dto.word, { ...oldWord, gloss: null, tags: ['a', 'b'] })).toMatchObject({ gloss: null, tags: ['a', 'b'] })
    expect(decode(dto.word, fx.wordJson)).toMatchObject({ gloss: 'a small furry pet', tags: ['animal'] })
    expect(() => decode(dto.word, { ...fx.wordJson, tags: 'x' })).toThrow('$.tags')
  })

  it('reads syllables and sentences (contract §4, §5), dropping unknown fields', () => {
    const base = { id: 's1', key: 'sw.syllable.ki', languageCode: 'sw', text: 'ki', hasAudio: false, createdAt: fx.T, updatedAt: fx.T, extra: 1 }
    expect(decode(dto.syllable, base)).toEqual({ id: 's1', key: 'sw.syllable.ki', languageCode: 'sw', text: 'ki', hasAudio: false, createdAt: fx.T, updatedAt: fx.T })
    expect(decode(dto.sentence, { ...base, gloss: null })).toMatchObject({ gloss: null })
    expect(decode(dto.sentence, { ...base, gloss: 'hello' })).toMatchObject({ gloss: 'hello' })
    expect(() => decode(dto.sentence, base)).toThrow('$.gloss')
    expect(() => decode(dto.syllable, { ...base, hasAudio: 'no' })).toThrow('$.hasAudio')
  })

  it('reads a missing publicAudioUrl as null while the API catches up (spec 009, research R4)', () => {
    const { publicAudioUrl: _sound, ...oldSound } = fx.soundJson
    const { publicAudioUrl: _word, ...oldWord } = fx.wordJson
    expect(decode(dto.sound, oldSound).publicAudioUrl).toBeNull()
    const word = decode(dto.word, { ...oldWord, hasAudio: true, segments: [{ position: 0, sound: { ...oldSound, graphemeText: 'c' } }] })
    expect(word.publicAudioUrl).toBeNull()
    expect(word.segments[0]?.sound.publicAudioUrl).toBeNull()
    expect(decode(dto.word, { ...fx.wordJson, publicAudioUrl: 'https://api.example.org/api/public/words/w/audio' }).publicAudioUrl).toBe(
      'https://api.example.org/api/public/words/w/audio',
    )
  })

  it('reads apps and contents (spec 008), keeping schemas and documents as they are and dropping audit fields', () => {
    expect(decode(dto.appSummary, fx.appSummaryJson)).toEqual(fx.appSummaryJson)
    const app = decode(dto.app, fx.appJson)
    expect(app.schema).toEqual(fx.appSchemaJson)
    expect(app).not.toHaveProperty('createdBy')
    expect(decode(dto.contentSummary, fx.contentSummaryJson)).not.toHaveProperty('updatedBy')
    expect(decode(dto.appContent, fx.appContentJson).data).toEqual(fx.appContentJson.data)
    // A document may be any JSON value, null and arrays included.
    expect(decode(dto.appContent, { ...fx.appContentJson, data: null }).data).toBeNull()
    expect(decode(dto.appContent, { ...fx.appContentJson, data: [1] }).data).toEqual([1])
  })

  it('reads an app without schemaProblems, which the API sends only for needs-import, as no problems (contract v5.1 §8.2)', () => {
    expect(fx.appJson).not.toHaveProperty('schemaProblems')
    expect(decode(dto.app, fx.appJson)).toMatchObject({ schemaStatus: 'current', schemaProblems: [] })
    const problem = { code: 'SCHEMA_MISSING', severity: 'error', message: 'The app has no schema yet' }
    expect(decode(dto.app, { ...fx.appJson, schemaStatus: 'needs-import', schemaProblems: [problem] }).schemaProblems).toEqual([problem])
    // Every other App and AppSummary field is required by the contract and the API's OpenAPI document.
    for (const key of ['schemaRevision', 'latestSchemaRevision', 'schemaStatus', 'schema', 'schemaVersion'] as const) {
      const { [key]: _dropped, ...rest } = fx.appJson
      expect(() => decode(dto.app, rest)).toThrow(`$.${key}`)
    }
  })

  it.each([
    ['an app whose schema is an array', dto.app, { ...fx.appJson, schema: [] }, '$.schema'],
    ['an app whose schemaProblems is not a list (contract v5)', dto.app, { ...fx.appJson, schemaProblems: {} }, '$.schemaProblems'],
    ['an app whose schemaRevision is text', dto.app, { ...fx.appJson, schemaRevision: '1' }, '$.schemaRevision'],
    ['an app summary without a content count', dto.appSummary, { ...fx.appSummaryJson, contentCount: undefined }, '$.contentCount'],
    ['a content without a language', dto.contentSummary, { ...fx.contentSummaryJson, langCode: null }, '$.langCode'],
  ])('rejects %s (spec 008)', (_, decoder: Decoder<unknown>, json, path) => {
    expect(() => decode(decoder, json)).toThrow(path)
  })
})
