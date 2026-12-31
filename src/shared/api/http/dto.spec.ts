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

  it('reads whether the admin may add reviewers, and takes a missing answer as no (Git Issue 61)', () => {
    const user = (permissions?: unknown) => decode(dto.sessionAnswer, { ...fx.signedInJson, user: { ...fx.sessionUserJson, permissions } }).info.user
    expect(user({ canUpload: true, canEdit: true, canManageUsers: true, canAddReviewers: true })).toHaveProperty('canAddReviewers', true)
    for (const none of [undefined, {}, { canAddReviewers: false }]) expect(user(none)).not.toHaveProperty('canAddReviewers')
  })

  it('reads whether the person may use review assignments, and takes a missing answer as no (Git Issue 62)', () => {
    const user = (permissions?: unknown) => decode(dto.sessionAnswer, { ...fx.signedInJson, user: { ...fx.sessionUserJson, permissions } }).info.user
    expect(user({ canUseReviewAssignments: true })).toHaveProperty('canUseReviewAssignments', true)
    expect(user({ canUseReviewAssignments: true })).not.toHaveProperty('canAddReviewers')
    for (const none of [undefined, {}, { canAddReviewers: true }, { canUseReviewAssignments: false }]) expect(user(none)).not.toHaveProperty('canUseReviewAssignments')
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
    ['a session user whose permission to add reviewers is not a yes or no', dto.sessionAnswer, { ...fx.signedInJson, user: { email: 'a@b.org', name: null, picture: null, role: 'admin', permissions: { canAddReviewers: 'yes' } } }, '$.user.permissions.canAddReviewers'],
    ['a session user without a role', dto.sessionAnswer, { ...fx.signedInJson, user: { email: 'a@b.org', name: null, picture: null } }, '$.user.role'],
    ['a role that is not a string', dto.allowedUser, { ...fx.userJson, role: 3 }, '$.role'],
    ['an engine without an orientation', dto.engine, { ...fx.engineJson, orientation: undefined }, '$.orientation'],
  ])('rejects %s instead of guessing a default (FR-006)', (_, decoder, json, path) => {
    expect(() => decode(decoder, json)).toThrow(DecodeError)
    expect(() => decode(decoder, json)).toThrow(path)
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
    expect(decode(dto.languageWithCounts, fx.languageJson)).toEqual({ ...language, games: 3 })
    expect(decode(dto.language, fx.languageJson)).toEqual(language)
  })

  it.each([
    ['the sum of the two old counts when an older API sends no `games`', {}, 3],
    ['0 when it sends none of them', { gamesInProduction: undefined, gamesInDevelopment: undefined }, 0],
    ['its own `games` when it sends one, 0 included', { games: 0 }, 0],
  ])('reads as the number of games %s (Git Issue #45)', (_, sent, games) => {
    const { games: _games, ...older } = fx.languageJson
    expect(decode(dto.languageWithCounts, { ...older, ...sent }).games).toBe(games)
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

  it('reads engines and content items', () => {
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
      size: 2048,
      hasIcon: true,
      versionNotes: 'Fix audio',
      createdAt: fx.T,
      pinnedBy: [],
    })
  })

  it('reads the manifests that pin a content version, in the order sent (Git Issue 148)', () => {
    expect(decode(dto.inventoryItem, fx.pinnedContentItemJson).pinnedBy).toEqual([
      { id: '7a2b3c40-0000-4000-8000-000000000001', name: 'Swahili', langCode: 'sw' },
      { id: '7a2b3c40-0000-4000-8000-000000000002', name: 'Swahili study', langCode: 'sw' },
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

  it('reads tokens, splitting a created token into its value and record', () => {
    expect(decode(dto.mcpToken, fx.tokenJson)).toEqual(fx.tokenJson)
    expect(decode(dto.createdToken, fx.createdTokenJson)).toEqual({ token: fx.createdTokenJson.token, record: fx.tokenJson })
  })

  it('reads allowed users with their stable id (spec 047)', () => {
    expect(decode(dto.allowedUser, fx.userJson)).toEqual({
      id: fx.userJson.id,
      email: 'contributor@curiouslearning.org',
      role: 'contributor',
      note: null,
      addedBy: 'admin@curiouslearning.org',
      createdAt: fx.T,
      status: 'active',
      deactivatedAt: null,
      reviewLanguages: [],
    })
  })

  it('reads a user from an API before Git Issue 61 as having no review languages', () => {
    const { reviewLanguages: _languages, ...older } = fx.userJson
    expect(decode(dto.allowedUser, older).reviewLanguages).toEqual([])
  })

  it('reads a user without a status, from an API before Git Issue 117, as active', () => {
    const { status: _status, deactivatedAt: _at, ...older } = fx.deactivatedUserJson
    expect(decode(dto.allowedUser, older)).toMatchObject({ status: 'active', deactivatedAt: null })
  })

  it.each<[string, Decoder<unknown>, unknown, string]>([
    ['a user without a stable id (spec 047)', dto.allowedUser, { ...fx.userJson, id: undefined }, '$.id'],
    ['a user with an unknown status (Git Issue 117)', dto.allowedUser, { ...fx.userJson, status: 'removed' }, '$.status'],
    ['a session with an unknown provider', dto.sessionAnswer, { ...fx.signedOutJson, provider: 'saml' }, '$.provider'],
    ['a content item of an unknown kind', dto.inventoryItem, { ...fx.contentItemJson, kind: 'video' }, '$.kind'],
    ['a content item whose pinning manifests are not a list (Git Issue 148)', dto.inventoryItem, { ...fx.contentItemJson, pinnedBy: null }, '$.pinnedBy'],
    [
      'a content item with a pinning manifest without its language (Git Issue 148)',
      dto.inventoryItem,
      { ...fx.contentItemJson, pinnedBy: [{ id: 'm1', name: 'Swahili' }] },
      '$.pinnedBy[0].langCode',
    ],
    ['a language without counts', dto.languageWithCounts, { code: 'sw', displayName: 'Swahili' }, '$.displayNameNative'],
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

  it('reads a content\'s pending drafts and a version\'s draft status, as none from an API without drafts (Git Issue 120)', () => {
    expect(decode(dto.contentSummary, fx.contentWithDraftJson).drafts).toEqual([fx.draftContentVersionJson])
    const { drafts: _drafts, ...older } = fx.contentSummaryJson
    expect(decode(dto.contentSummary, older).drafts).toEqual([])
    expect(decode(dto.contentSummary, fx.proposedContentJson)).toMatchObject({ proposed: true, versions: [] })
    const { proposed: _proposed, ...beforeProposals } = fx.contentSummaryJson
    expect(decode(dto.contentSummary, beforeProposals).proposed).toBe(false)
    const accepted = { ...fx.contentVersionSummaryJson, source: 'accepted', draftStatus: 'accepted', reviewedBy: 'editor@curiouslearning.org', reviewedAt: fx.T }
    expect(decode(dto.appContent, { ...fx.appContentJson, version: accepted }).version).toMatchObject({
      source: 'accepted',
      draftStatus: 'accepted',
      reviewedBy: 'editor@curiouslearning.org',
      reviewedAt: fx.T,
    })
    const { draftStatus: _s, reviewedBy: _b, reviewedAt: _a, ...olderVersion } = fx.contentVersionSummaryJson
    expect(decode(dto.appContent, { ...fx.appContentJson, version: olderVersion }).version).toMatchObject({ draftStatus: null, reviewedBy: null, reviewedAt: null })
    expect(() => decode(dto.appContent, { ...fx.appContentJson, version: { ...fx.contentVersionSummaryJson, draftStatus: 'maybe' } })).toThrow('$.version.draftStatus')
  })

  it('reads a language version: what is missing, and the stored draft with its generated source (Git Issue 55)', () => {
    const missing = decode(dto.languageVersionResult, fx.languageVersionResultJson)
    expect(missing).toEqual(fx.languageVersionResultJson)
    const created = decode(dto.languageVersionResult, fx.languageVersionCreatedJson)
    expect(created.content).toMatchObject({ proposed: true, version: { source: 'generated', draftStatus: 'pending' } })
    expect(() => decode(dto.languageVersionResult, { ...fx.languageVersionResultJson, missing: [{ ...fx.languageVersionResultJson.missing[0], type: 'phoneme' }] })).toThrow('$.missing[0].type')
    expect(() => decode(dto.languageVersionResult, { ...fx.languageVersionResultJson, missingByType: { grapheme: 1 } })).toThrow('$.missingByType.word')
  })

  it('reads how each of a content’s drafts was written, an older API’s summary without one as unknown (Git Issue 55, review)', () => {
    const { source: _source, ...older } = fx.draftContentVersionJson
    const drafts = [fx.draftContentVersionJson, { ...fx.draftContentVersionJson, source: 'generated' }, older]
    expect(decode(dto.appContent, { ...fx.appContentJson, drafts }).drafts.map((d) => d.source)).toEqual(['editor', 'generated', null])
  })

  it('reads the target’s draft waiting for review that a language version replaces, and the one it replaced (Git Issue 55, review)', () => {
    expect(decode(dto.languageVersionResult, fx.languageVersionResultJson).pendingDraft).toEqual({ id: '6f1c2a3b-0000-4000-8000-000000000913', createdBy: 'editor@curiouslearning.org', createdAt: fx.languageVersionResultJson.pendingDraft.createdAt, source: 'editor' })
    expect(decode(dto.languageVersionResult, fx.languageVersionCreatedJson)).toMatchObject({ pendingDraft: null, supersededDraftId: null })
    expect(decode(dto.languageVersionResult, { ...fx.languageVersionCreatedJson, supersededDraftId: '6f1c2a3b-0000-4000-8000-000000000913' }).supersededDraftId).toBe('6f1c2a3b-0000-4000-8000-000000000913')
    expect(() => decode(dto.languageVersionResult, { ...fx.languageVersionResultJson, pendingDraft: { ...fx.languageVersionResultJson.pendingDraft, createdBy: null } })).toThrow('$.pendingDraft.createdBy')
  })

  it('reads a language version’s pairings and the references that need a choice, with their candidates (Git Issue 55, review)', () => {
    const result = decode(dto.languageVersionResult, fx.languageVersionResultJson)
    expect(result.matched).toEqual([{ path: '/Levels/0/Words/0', type: 'word', sourceId: fx.languageVersionResultJson.matched[0]?.sourceId, targetId: fx.languageVersionResultJson.matched[0]?.targetId, label: 'cat', targetLabel: 'paka', chosen: false }])
    expect(result.needsChoice[0]?.candidates.map((c) => c.label)).toEqual(['popo', 'gongo'])
    expect(decode(dto.languageVersionResult, fx.languageVersionCreatedJson).matched.filter((m) => m.chosen)).toHaveLength(1)
    const choice = fx.languageVersionResultJson.needsChoice[0]
    expect(() => decode(dto.languageVersionResult, { ...fx.languageVersionResultJson, needsChoice: [{ ...choice, candidates: [{ id: 1, label: 'x' }] }] })).toThrow('$.needsChoice[0].candidates[0].id')
    expect(() => decode(dto.languageVersionResult, { ...fx.languageVersionResultJson, matched: [{ ...fx.languageVersionResultJson.matched[0], chosen: 'no' }] })).toThrow('$.matched[0].chosen')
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
