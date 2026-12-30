import { fakeFetch } from '@/test/fakeFetch'

import type { CmsApi } from '../CmsApi'
import type { Definition } from '../types'
import { createHttpApi } from './createHttpApi'

const text = { displayName: 'X', displayNameNative: '', description: '' }

/** Every CmsApi member with the request it must send (method and path, as in contracts/http-mapping.md). */
const DEFINITION: Definition = { format: 'cms-definition/1', schemaVersion: '1.0.0', root: { type: 'object', fields: [] }, definitions: {} }

const REQUESTS: readonly (readonly [string, string, (api: CmsApi) => Promise<unknown>])[] = [
  ['session.getSession', 'GET /api/me', (a) => a.session.getSession()],
  ['session.signOut', 'DELETE /api/session', (a) => a.session.signOut()],
  ['languages.list', 'GET /api/languages', (a) => a.languages.list()],
  ['languages.listWithCounts', 'GET /api/languages', (a) => a.languages.listWithCounts()],
  ['languages.create', 'POST /api/languages', (a) => a.languages.create({ code: 'yo', ...text })],
  ['languages.update', 'PATCH /api/languages/yo', (a) => a.languages.update('yo', text)],
  ['languages.setStatus', 'POST /api/languages/yo/status', (a) => a.languages.setStatus('yo', 'active')],
  ['languages.seedFromTemplate', 'POST /api/languages/yo/seed-from-template', (a) => a.languages.seedFromTemplate('yo')],
  ['stateMachines.get', 'GET /api/languages/_states', (a) => a.stateMachines.get('/api/languages/_states')],
  ['languages.remove', 'DELETE /api/languages/yo', (a) => a.languages.remove('yo')],
  ['content.inventory', 'GET /api/content-items', (a) => a.content.inventory()],
  ['content.engines', 'GET /api/engines', (a) => a.content.engines()],
  ['content.setOrientation', 'PATCH /api/engines/wg', (a) => a.content.setOrientation('wg', 'auto')],
  ['content.item', 'GET /api/content-items/i1', (a) => a.content.item('i1')],
  ['content.provenance', 'GET /api/content-items/i1/provenance', (a) => a.content.provenance('i1')],
  ['content.updateNotes', 'PATCH /api/content-items/i1', (a) => a.content.updateNotes('i1', 'n')],
  ['content.setCacheable', 'PATCH /api/engines/wg', (a) => a.content.setCacheable('wg', false)],
  ['content.deleteVersion', 'DELETE /api/content-items/i1', (a) => a.content.deleteVersion('i1')],
  ['content.previewInfo', 'POST /api/content-items/i1/previews', (a) => a.content.previewInfo('i1')],
  ['content.draftPreviewInfo', 'POST /api/languages/sw/apps/ftm/previews', (a) => a.content.draftPreviewInfo('sw', 'ftm')],
  ['slugs.engines', 'GET /api/engine-slugs', (a) => a.slugs.engines()],
  ['slugs.cores', 'GET /api/core-slugs', (a) => a.slugs.cores()],
  ['slugs.reserveEngine', 'POST /api/engine-slugs', (a) => a.slugs.reserveEngine('wg')],
  ['slugs.reserveCore', 'POST /api/core-slugs', (a) => a.slugs.reserveCore('sb', 'lion')],
  ['tokens.listOwn', 'GET /api/mcp-tokens', (a) => a.tokens.listOwn()],
  ['tokens.listAll', 'GET /api/mcp-tokens', (a) => a.tokens.listAll()],
  ['tokens.create', 'POST /api/mcp-tokens', (a) => a.tokens.create({ name: 't', permission: 'upload' })],
  ['tokens.removeOwn', 'DELETE /api/mcp-tokens/t1', (a) => a.tokens.removeOwn('t1')],
  ['tokens.removeAny', 'DELETE /api/mcp-tokens/t1', (a) => a.tokens.removeAny('t1')],
  ['users.list', 'GET /api/users', (a) => a.users.list()],
  ['users.add', 'POST /api/users', (a) => a.users.add({ email: 'n@x.org', note: '', role: 'user' })],
  ['users.update', 'PATCH /api/users/n%40x.org', (a) => a.users.update('n@x.org', { role: 'admin', expectedRole: 'user' })],
  ['users.remove', 'DELETE /api/users/n%40x.org', (a) => a.users.remove('n@x.org')],
  ['graphemes.list', 'GET /api/graphemes', (a) => a.graphemes.list('en')],
  ['graphemes.get', 'GET /api/graphemes/g1', (a) => a.graphemes.get('g1')],
  ['graphemes.create', 'POST /api/graphemes', (a) => a.graphemes.create({ languageCode: 'en', text: 'c' })],
  ['graphemes.update', 'PATCH /api/graphemes/g1', (a) => a.graphemes.update('g1', { notes: '' })],
  ['graphemes.remove', 'DELETE /api/graphemes/g1', (a) => a.graphemes.remove('g1')],
  ['graphemes.uploadImage', 'PUT /api/graphemes/g1/image', (a) => a.graphemes.uploadImage('g1', new File(['p'], 'c.png'))],
  ['graphemes.removeImage', 'DELETE /api/graphemes/g1/image', (a) => a.graphemes.removeImage('g1')],
  ['graphemes.addSound', 'POST /api/graphemes/g1/sounds', (a) => a.graphemes.addSound('g1', 'p1')],
  ['graphemes.updateSound', 'PATCH /api/graphemes/g1/sounds/s1', (a) => a.graphemes.updateSound('g1', 's1', { sortOrder: 1 })],
  ['graphemes.removeSound', 'DELETE /api/graphemes/g1/sounds/s1', (a) => a.graphemes.removeSound('g1', 's1')],
  [
    'graphemes.uploadSoundAudio',
    'PUT /api/graphemes/g1/sounds/s1/audio',
    (a) => a.graphemes.uploadSoundAudio('g1', 's1', new File(['a'], 'k.mp3')),
  ],
  ['graphemes.removeSoundAudio', 'DELETE /api/graphemes/g1/sounds/s1/audio', (a) => a.graphemes.removeSoundAudio('g1', 's1')],
  ['phonemes.list', 'GET /api/phonemes', (a) => a.phonemes.list('en')],
  ['phonemes.create', 'POST /api/phonemes', (a) => a.phonemes.create({ languageCode: 'en', label: '/k/' })],
  ['phonemes.update', 'PATCH /api/phonemes/p1', (a) => a.phonemes.update('p1', { ipa: null })],
  ['phonemes.remove', 'DELETE /api/phonemes/p1', (a) => a.phonemes.remove('p1')],
  ['words.list', 'GET /api/words', (a) => a.words.list('en')],
  ['words.get', 'GET /api/words/w1', (a) => a.words.get('w1')],
  ['words.create', 'POST /api/words', (a) => a.words.create({ languageCode: 'en', text: 'cat', segments: [] })],
  ['words.update', 'PATCH /api/words/w1', (a) => a.words.update('w1', { text: 'cat' })],
  ['words.remove', 'DELETE /api/words/w1', (a) => a.words.remove('w1')],
  ['words.uploadAudio', 'PUT /api/words/w1/audio', (a) => a.words.uploadAudio('w1', new File(['a'], 'cat.mp3'))],
  ['words.removeAudio', 'DELETE /api/words/w1/audio', (a) => a.words.removeAudio('w1')],
  ['syllables.list', 'GET /api/syllables', (a) => a.syllables.list('sw')],
  ['syllables.get', 'GET /api/syllables/x1', (a) => a.syllables.get('x1')],
  ['syllables.create', 'POST /api/syllables', (a) => a.syllables.create({ languageCode: 'sw', text: 'ki' })],
  ['syllables.update', 'PATCH /api/syllables/x1', (a) => a.syllables.update('x1', { text: 'ka' })],
  ['syllables.remove', 'DELETE /api/syllables/x1', (a) => a.syllables.remove('x1')],
  ['syllables.usages', 'GET /api/syllables/x1/usages', (a) => a.syllables.usages('x1')],
  ['syllables.uploadAudio', 'PUT /api/syllables/x1/audio', (a) => a.syllables.uploadAudio('x1', new File(['a'], 'k.mp3'))],
  ['syllables.removeAudio', 'DELETE /api/syllables/x1/audio', (a) => a.syllables.removeAudio('x1')],
  ['sentences.list', 'GET /api/sentences', (a) => a.sentences.list('sw')],
  ['sentences.get', 'GET /api/sentences/x1', (a) => a.sentences.get('x1')],
  ['sentences.create', 'POST /api/sentences', (a) => a.sentences.create({ languageCode: 'sw', text: 'ki' })],
  ['sentences.update', 'PATCH /api/sentences/x1', (a) => a.sentences.update('x1', { text: 'ka' })],
  ['sentences.remove', 'DELETE /api/sentences/x1', (a) => a.sentences.remove('x1')],
  ['sentences.usages', 'GET /api/sentences/x1/usages', (a) => a.sentences.usages('x1')],
  ['sentences.uploadAudio', 'PUT /api/sentences/x1/audio', (a) => a.sentences.uploadAudio('x1', new File(['a'], 'k.mp3'))],
  ['sentences.removeAudio', 'DELETE /api/sentences/x1/audio', (a) => a.sentences.removeAudio('x1')],
  ['uiTexts.list', 'GET /api/ui-texts', (a) => a.uiTexts.list('fr')],
  ['uiTexts.create', 'POST /api/ui-texts', (a) => a.uiTexts.create({ languageCode: 'fr', uiKey: 'common.cancel', text: 'Annuler' })],
  ['uiTexts.update', 'PATCH /api/ui-texts/u1', (a) => a.uiTexts.update('u1', { text: 'Annuler' })],
  ['uiTexts.remove', 'DELETE /api/ui-texts/u1', (a) => a.uiTexts.remove('u1')],
  ['uiTexts.uploadAudio', 'PUT /api/ui-texts/u1/audio', (a) => a.uiTexts.uploadAudio('u1', new File(['a'], 'k.mp3'))],
  ['uiTexts.removeAudio', 'DELETE /api/ui-texts/u1/audio', (a) => a.uiTexts.removeAudio('u1')],
  ['uiTexts.previewImport', 'POST /api/ui-texts/import/preview', (a) => a.uiTexts.previewImport({ 'common.cancel': 'Cancel' })],
  ['uiTexts.importStrings', 'POST /api/ui-texts/import', (a) => a.uiTexts.importStrings({ 'common.cancel': 'Cancel' })],
  ['uiTexts.approve', 'POST /api/ui-texts/u1/approval', (a) => a.uiTexts.approve('u1')],
  ['uiTexts.audit', 'GET /api/ui-texts/audit', (a) => a.uiTexts.audit()],
  ['uiTexts.exportFile', 'GET /api/ui-texts/export', (a) => a.uiTexts.exportFile('fr')],
  ['library.summary', 'GET /api/library/summary', (a) => a.library.summary('sw')],
  ['library.assets', 'GET /api/library/assets', (a) => a.library.assets({ language: 'sw', type: 'word' })],
  ['library.asset', 'GET /api/library/assets/x1', (a) => a.library.asset('x1')],
  ['library.usages', 'GET /api/library/assets/x1/usages', (a) => a.library.usages('x1')],
  ['library.createSnapshot', 'POST /api/library/snapshots', (a) => a.library.createSnapshot('sw')],
  ['library.latestSnapshot', 'GET /api/library/snapshots/latest', (a) => a.library.latestSnapshot('sw')],
  ['library.snapshot', 'GET /api/library/snapshots/sw-2026-11-06.1', (a) => a.library.snapshot('sw-2026-11-06.1')],
  ['library.snapshots', 'GET /api/library/snapshots', (a) => a.library.snapshots('sw')],
  ['library.acceptMediaDraft', 'POST /api/library/media-drafts/d1/accept', (a) => a.library.acceptMediaDraft('d1')],
  ['library.discardMediaDraft', 'POST /api/library/media-drafts/d1/discard', (a) => a.library.discardMediaDraft('d1')],
  ['library.worklist', 'GET /api/languages/sw/worklist', (a) => a.library.worklist('sw')],
  ['library.reviews', 'GET /api/library/assets/x1/reviews', (a) => a.library.reviews('x1')],
  ['library.addReview', 'POST /api/library/assets/x1/reviews', (a) => a.library.addReview('x1', { state: 'aiChecked' })],
  ['library.addRecordingReview', 'POST /api/library/audio-versions/v1/reviews', (a) => a.library.addRecordingReview('v1', { state: 'aiChecked' })],
  ['library.audioVersions', 'GET /api/library/assets/x1/audio-versions', (a) => a.library.audioVersions('x1')],
  ['apps.list', 'GET /api/apps', (a) => a.apps.list()],
  ['apps.get', 'GET /api/apps/a1', (a) => a.apps.get('a1')],
  ['apps.create', 'POST /api/apps', (a) => a.apps.create({ name: 'A', url: 'https://a.org/', definition: DEFINITION })],
  ['apps.update', 'PATCH /api/apps/a1', (a) => a.apps.update('a1', { name: 'A' })],
  ['apps.remove', 'DELETE /api/apps/a1', (a) => a.apps.remove('a1')],
  ['schemas.active', 'GET /api/apps/a1/schema', (a) => a.schemas.active('a1')],
  ['schemas.versions', 'GET /api/apps/a1/schema/versions', (a) => a.schemas.versions('a1')],
  ['schemas.version', 'GET /api/apps/a1/schema/versions/2', (a) => a.schemas.version('a1', 2)],
  ['schemas.save', 'POST /api/apps/a1/schema/versions', (a) => a.schemas.save('a1', { definition: DEFINITION, baseRevision: null })],
  ['schemas.check', 'POST /api/apps/a1/schema/check', (a) => a.schemas.check('a1', DEFINITION)],
  ['schemas.importSchema', 'POST /api/apps/a1/schema/import', (a) => a.schemas.importSchema('a1', { from: 'app-url' })],
  ['schemas.activate', 'POST /api/apps/a1/schema/versions/2/activate', (a) => a.schemas.activate('a1', 2)],
  ['graphemes.usages', 'GET /api/graphemes/g1/usages', (a) => a.graphemes.usages('g1')],
  ['graphemes.soundUsages', 'GET /api/graphemes/g1/sounds/s1/usages', (a) => a.graphemes.soundUsages('g1', 's1')],
  ['words.usages', 'GET /api/words/w1/usages', (a) => a.words.usages('w1')],
  ['schemas.readiness', 'GET /api/apps/a1/schema/versions/2/readiness', (a) => a.schemas.readiness('a1', 2)],
  ['schemas.activations', 'GET /api/apps/a1/schema/activations', (a) => a.schemas.activations('a1')],
  ['schemas.proposal', 'GET /api/apps/a1/schema/proposal', (a) => a.schemas.proposal('a1')],
  ['schemas.dismissProposal', 'DELETE /api/apps/a1/schema/proposal', (a) => a.schemas.dismissProposal('a1', 'i1')],
  ['appContents.list', 'GET /api/apps/a1/contents', (a) => a.appContents.list('a1', 'en')],
  ['appContents.get', 'GET /api/apps/a1/contents/c1', (a) => a.appContents.get('a1', 'c1')],
  ['appContents.create', 'POST /api/apps/a1/contents', (a) => a.appContents.create('a1', { name: 'C', langCode: 'en', data: {} })],
  ['appContents.update', 'PATCH /api/apps/a1/contents/c1', (a) => a.appContents.update('a1', 'c1', { name: 'C' })],
  ['appContents.remove', 'DELETE /api/apps/a1/contents/c1', (a) => a.appContents.remove('a1', 'c1')],
  ['appContents.versions', 'GET /api/apps/a1/contents/c1/versions', (a) => a.appContents.versions('a1', 'c1')],
  ['appContents.version', 'GET /api/apps/a1/contents/c1/versions/v1', (a) => a.appContents.version('a1', 'c1', 'v1')],
  ['appContents.prepare', 'POST /api/apps/a1/contents/c1/versions/prepare', (a) => a.appContents.prepare('a1', 'c1', { schemaRevision: 2 })],
  ['appContents.resolve', 'POST /api/apps/a1/contents/c1/resolve', (a) => a.appContents.resolve('a1', 'c1')],
  ['appContents.acceptDraft', 'POST /api/apps/a1/contents/c1/versions/v1/accept', (a) => a.appContents.acceptDraft('a1', 'c1', 'v1')],
  ['appContents.discardDraft', 'POST /api/apps/a1/contents/c1/versions/v1/discard', (a) => a.appContents.discardDraft('a1', 'c1', 'v1')],
  ['appContents.createLanguageVersion', 'POST /api/apps/a1/contents/c1/language-version', (a) => a.appContents.createLanguageVersion('a1', 'c1', { langCode: 'sw' })],
  [
    'uploads.uploadEngine',
    'POST /api/content-items',
    (a) => a.uploads.uploadEngine({ engineSlug: 'wg', file: new File(['z'], 'e.zip'), versionNotes: '', meta: null }),
  ],
  [
    'uploads.uploadCore',
    'POST /api/content-items',
    (a) =>
      a.uploads.uploadCore({ engineSlug: 'sb', bookSlug: 'b', bookTitle: 'B', versionNotes: '', file: new File(['z'], 'c.zip') }),
  ],
  [
    'uploads.uploadLanguagePack',
    'POST /api/content-items',
    (a) =>
      a.uploads.uploadLanguagePack({
        engineSlug: 'wg',
        langCode: 'sw',
        bookSlug: null,
        versionNotes: '',
        file: new File(['z'], 'l.zip'),
        icon: new File(['p'], 'icon.png', { type: 'image/png' }),
      }),
  ],
  // CLT-129: game asset requirements.
  ['requirements.get', 'GET /api/requirements/ftm', (a) => a.requirements.get({ engineSlug: 'ftm', coreSlug: null })],
  ['requirements.versions', 'GET /api/requirements/ftm/versions', (a) => a.requirements.versions({ engineSlug: 'ftm', coreSlug: null })],
  ['requirements.version', 'GET /api/requirements/ftm/versions/2', (a) => a.requirements.version({ engineSlug: 'ftm', coreSlug: null }, 2)],
  [
    'requirements.save',
    'POST /api/requirements/ftm',
    (a) => a.requirements.save({ engineSlug: 'ftm', coreSlug: null }, { note: '', rules: [], baseRevision: null }),
  ],
  [
    'requirements.activate',
    'POST /api/requirements/ftm/versions/2/activate',
    (a) => a.requirements.activate({ engineSlug: 'ftm', coreSlug: null }, 2),
  ],
  ['requirements.log', 'GET /api/requirements/ftm/log', (a) => a.requirements.log({ engineSlug: 'ftm', coreSlug: null })],
  [
    'requirements.check',
    'GET /api/requirements/crwp/cores/my-family/check',
    (a) => a.requirements.check({ engineSlug: 'crwp', coreSlug: 'my-family' }, 'en'),
  ],
  ['requirements.dryRun', 'POST /api/requirements/ftm/dry-run', (a) => a.requirements.dryRun({ engineSlug: 'ftm', coreSlug: null }, 'en', [])],
  [
    'requirements.importFile',
    'POST /api/requirements/ftm/import',
    (a) => a.requirements.importFile({ engineSlug: 'ftm', coreSlug: null }, { formatVersion: 1, rules: [] }),
  ],
  // CLT-130: a language's asset set and its apps' checks.
  ['requirements.languageAssets', 'GET /api/languages/en/assets', (a) => a.requirements.languageAssets('en')],
  // Spec 021 (CLT-211): the live revision and publishing (the API's spec 032).
  ['revisions.live', 'GET /api/revisions/live', (a) => a.revisions.live()],
  ['revisions.publish', 'POST /api/revisions', (a) => a.revisions.publish()],
  // Spec 025 (CLT-222): preview, history and rollback (the API's spec 036).
  ['revisions.preview', 'GET /api/revisions/preview', (a) => a.revisions.preview()],
  ['revisions.list', 'GET /api/revisions', (a) => a.revisions.list({ limit: 20, offset: 0 })],
  ['revisions.get', 'GET /api/revisions/4', (a) => a.revisions.get(4)],
  ['revisions.rollback', 'POST /api/revisions/4/rollback', (a) => a.revisions.rollback(4)],
  // Spec 024 (CLT-214): a language's app list and its overrides.
  ['languageApps.list', 'GET /api/languages/sw/apps', (a) => a.languageApps.list('sw')],
  ['languageApps.setState', 'PUT /api/languages/sw/apps/ftm/state', (a) => a.languageApps.setState('sw', 'ftm', 'off')],
  ['languageApps.setTitle', 'PUT /api/languages/sw/apps/ftm/title', (a) => a.languageApps.setTitle('sw', 'ftm', null)],
  ['languageApps.setOrder', 'PUT /api/languages/sw/apps/order', (a) => a.languageApps.setOrder('sw', ['ftm'])],
  ['languageApps.reset', 'DELETE /api/languages/sw/apps/ftm/override', (a) => a.languageApps.reset('sw', 'ftm')],
  // Git Issue #46: the activity library.
  ['activityLibrary.tree', 'GET /api/activity-library', (a) => a.activityLibrary.tree()],
  ['activityLibrary.engine', 'GET /api/activity-library/wg', (a) => a.activityLibrary.engine('wg')],
  ['activityLibrary.language', 'GET /api/activity-library/wg/languages/sw', (a) => a.activityLibrary.language('wg', 'sw', null)],
  // Git Issue 111: the Home page summary.
  ['home.summary', 'GET /api/home/summary', (a) => a.home.summary()],
  // Git Issue 123: manifests.
  ['gameManifests.list', 'GET /api/game-manifests', (a) => a.gameManifests.list()],
  ['gameManifests.get', 'GET /api/game-manifests/m1', (a) => a.gameManifests.get('m1')],
  ['gameManifests.addEntry', 'POST /api/game-manifests/m1/entries', (a) => a.gameManifests.addEntry('m1', 'wg', 1)],
  ['gameManifests.removeEntry', 'DELETE /api/game-manifests/m1/entries/wg', (a) => a.gameManifests.removeEntry('m1', 'wg', 1)],
  ['gameManifests.pin', 'PUT /api/game-manifests/m1/entries/wg/pins/lang', (a) => a.gameManifests.pin('m1', 'wg', 'lang', 'i1', 1)],
  // Git Issue 116: create, rename/describe, delete, switch/retitle, order.
  ['gameManifests.create', 'POST /api/game-manifests', (a) => a.gameManifests.create({ purpose: 'study', langCode: 'sw', name: 'S' })],
  ['gameManifests.update', 'PATCH /api/game-manifests/m1', (a) => a.gameManifests.update('m1', { name: 'S' }, 1)],
  ['gameManifests.remove', 'DELETE /api/game-manifests/m1', (a) => a.gameManifests.remove('m1', 1)],
  ['gameManifests.changeEntry', 'PATCH /api/game-manifests/m1/entries/wg', (a) => a.gameManifests.changeEntry('m1', 'wg', { enabled: true }, 1)],
  ['gameManifests.order', 'PUT /api/game-manifests/m1/order', (a) => a.gameManifests.order('m1', ['wg'], 1)],
  // Git Issue 122: promote and move back.
  ['gameManifests.promote', 'POST /api/game-manifests/m1/promotion', (a) => a.gameManifests.promote('m1', 1)],
  ['gameManifests.demote', 'POST /api/game-manifests/m1/demotion', (a) => a.gameManifests.demote('m1', 1)],
  // Git Issue 65: groups.
  ['groups.list', 'GET /api/groups', (a) => a.groups.list()],
  ['groups.get', 'GET /api/groups/g1', (a) => a.groups.get('g1')],
  ['groups.create', 'POST /api/groups', (a) => a.groups.create({ code: 'arm-a', name: 'A' })],
  ['groups.update', 'PATCH /api/groups/g1', (a) => a.groups.update('g1', { name: 'B' }, 1)],
  ['groups.give', 'PUT /api/groups/g1/manifests/m1', (a) => a.groups.give('g1', 'm1', 1)],
  ['groups.take', 'DELETE /api/groups/g1/manifests/m1', (a) => a.groups.take('g1', 'm1', 1)],
  // Git Issue 62: review assignments.
  ['reviewAssignments.list', 'GET /api/review-assignments', (a) => a.reviewAssignments.list({ limit: 50, offset: 0 })],
  ['reviewAssignments.reviewers', 'GET /api/review-assignments/reviewers', (a) => a.reviewAssignments.reviewers()],
  [
    'reviewAssignments.create',
    'POST /api/review-assignments',
    (a) => a.reviewAssignments.create({ language: 'sw', selection: { type: 'word', from: 1, to: 2 }, checklist: 'text', reviewerId: 'u1', dueOn: '2027-01-15' }),
  ],
  ['reviewAssignments.get', 'GET /api/review-assignments/r1', (a) => a.reviewAssignments.get('r1')],
  ['reviewAssignments.update', 'PATCH /api/review-assignments/r1', (a) => a.reviewAssignments.update('r1', { cancelled: true })],
  ['reviewAssignments.item', 'GET /api/review-assignments/r1/items/w1', (a) => a.reviewAssignments.item('r1', 'w1')],
  ['reviewAssignments.answer', 'PUT /api/review-assignments/r1/checks/c1/answer', (a) => a.reviewAssignments.answer('r1', 'c1', { verdict: 'ok', contentMarker: 'm1' })],
  ['auditLog.list', 'GET /api/audit-log', (a) => a.auditLog.list({ limit: 50, offset: 0 })],
  // Git Issue 61: what a reviewer reads.
  ['review.languages', 'GET /api/review/languages', (a) => a.review.languages()],
  ['review.assets', 'GET /api/review/assets', (a) => a.review.assets({ language: 'sw', type: 'word', limit: 50, offset: 0 })],
  ['review.games', 'GET /api/review/games', (a) => a.review.games('sw')],
]

/** Members that send no request of their own. */
const SYNCHRONOUS = [
  'session.signIn',
  'content.iconUrl',
  'graphemes.imageUrl',
  'graphemes.soundAudioUrl',
  'words.audioUrl',
  'syllables.audioUrl',
  'sentences.audioUrl',
  'uiTexts.audioUrl',
] as const


function memberNames(api: CmsApi): string[] {
  return Object.entries(api).flatMap(([namespace, members]: [string, object]) =>
    Object.keys(members).map((member) => `${namespace}.${member}`),
  )
}

describe('createHttpApi (FR-001, SC-001)', () => {
  it('covers all 194 CmsApi members: 186 requests and 8 synchronous ones, with no stubs', () => {
    const names = memberNames(createHttpApi({ baseUrl: '', fetch: fakeFetch().fetch }))
    expect(names).toHaveLength(194)
    const listed = [...new Set([...REQUESTS.map(([name]) => name), ...SYNCHRONOUS])]
    expect([...listed].sort()).toEqual([...names].sort())
    expect(REQUESTS).toHaveLength(186)
  })

  it.each(REQUESTS)('%s sends %s with credentials', async (_, route, call) => {
    const fake = fakeFetch()
    // Every answer is the fake 404; only the request matters here (each namespace spec checks the answers).
    await call(createHttpApi({ baseUrl: 'https://api.test', fetch: fake.fetch })).catch(() => undefined)
    const sent = fake.only()
    expect(`${sent.method} ${new URL(sent.url).pathname}`).toBe(route)
    expect(sent.credentials).toBe('include')
    expect(sent.url.startsWith('https://api.test/')).toBe(true)
  })

  it('serves the synchronous members without a request', async () => {
    const fake = fakeFetch()
    const api = createHttpApi({ baseUrl: '', fetch: fake.fetch })
    expect(api.session.signIn.kind).toBe('mock')
    expect(api.content.iconUrl('i1')).toBe('/api/content-items/i1/icon')
    expect(api.graphemes.imageUrl('g1')).toBe('/api/graphemes/g1/image')
    expect(api.graphemes.soundAudioUrl('g1', 's1')).toBe('/api/graphemes/g1/sounds/s1/audio')
    expect(api.words.audioUrl('w1')).toBe('/api/words/w1/audio')
    expect(fake.calls).toHaveLength(0)
  })
})
