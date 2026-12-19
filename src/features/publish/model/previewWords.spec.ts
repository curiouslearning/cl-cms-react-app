import type { RevisionAppProblem, RevisionLanguageChange } from '@/shared/api'

import { comparedToText, fieldList, languageChangeText, liveCountsText, packChangeText, problemText } from './previewWords'

const language = (over: Partial<RevisionLanguageChange>): RevisionLanguageChange => ({
  langCode: 'es',
  change: 'changed',
  reason: null,
  fields: [],
  apps: [],
  order: null,
  ...over,
})

describe('previewWords (spec 025, AC1, I13)', () => {
  it('says what the preview compares with', () => {
    expect(comparedToText(null)).toBe('Nothing published yet: everything below would be new.')
    expect(comparedToText({ number: 3, rollbackOf: null })).toBe('Compared with the live revision 3.')
    expect(comparedToText({ number: 4, rollbackOf: 1 })).toBe('Compared with the live revision 4, a rollback of revision 1.')
  })

  it('says how many languages and apps will be live (AC3)', () => {
    expect(liveCountsText({ languageCount: 2, appCount: 5 })).toBe('2 languages and 5 apps will be live.')
    expect(liveCountsText({ languageCount: 1, appCount: 1 })).toBe('1 language and 1 app will be live.')
  })

  it.each<[Partial<RevisionLanguageChange>, string]>([
    [{ change: 'added' }, 'Added'],
    [{ change: 'dropped', reason: 'not-active' }, 'Dropped: no longer Active'],
    [{ change: 'dropped', reason: 'no-visible-apps' }, 'Dropped: no app can be published'],
    [{ change: 'dropped', reason: 'deleted' }, 'Dropped: deleted from the CMS'],
    [{ change: 'dropped', reason: 'manifest-in-development' }, 'Dropped: its language manifest is in Development'],
    [{ change: 'dropped', reason: null }, 'Dropped'],
    [{ change: 'changed', fields: ['name', 'assets'] }, 'Changed: name, assets'],
    [{ change: 'changed' }, 'Changed'],
  ])('words a language change %j as %s', (over, text) => {
    expect(languageChangeText(language(over))).toBe(text)
  })

  it('names fields in plain words, keeping an unknown one as sent', () => {
    expect(fieldList(['nativeName', 'direction', 'userType', 'cacheable', 'url', 'brandNew'])).toBe(
      'native name, text direction, user type, offline caching, URL, brandNew',
    )
  })

  it('words a pack change with ids and versions, or none', () => {
    expect(packChangeText({ kind: 'lang', from: { id: 'p1', version: 2 }, to: { id: 'p2', version: null } })).toBe('Language pack: p1 v2 → p2')
    expect(packChangeText({ kind: 'core', from: null, to: { id: 'c1', version: 1 } })).toBe('Core pack: none → c1 v1')
    expect(packChangeText({ kind: 'engine', from: { id: 'e1', version: 3 }, to: null })).toBe('Engine pack: e1 v3 → none')
  })

  it.each<[RevisionAppProblem, string]>([
    [{ code: 'missing-runtime', missing: 'engine-pack' }, 'Its engine has no uploaded pack.'],
    [{ code: 'missing-runtime', missing: 'engine-record' }, 'Its engine is not registered in the CMS.'],
    [{ code: 'invalid-engine-settings', field: 'url', reason: 'not a URL' }, 'Its engine setting "url" is invalid: not a URL.'],
    [{ code: 'missing-book-pack', bookSlug: 'the-cat' }, 'The book "the-cat" has no uploaded pack.'],
    [{ code: 'missing-icon', pack: { id: 'p4', kind: 'lang', version: 2 } }, 'Its language pack p4 v2 has no icon.'],
    [{ code: 'pack-not-ready', pack: { id: 'p3', kind: 'core', version: 1 } }, 'Its core pack p3 v1 is not ready.'],
    [{ code: 'other', sent: 'new-problem' }, 'Problem: new-problem'],
  ])('words the problem %j', (problem, text) => {
    expect(problemText(problem)).toBe(text)
  })
})
