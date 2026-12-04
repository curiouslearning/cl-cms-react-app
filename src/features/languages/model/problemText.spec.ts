import type { AppProblem } from '@/shared/api'

import { packKindLabel, problemText } from './problemText'

describe('problems in plain words (spec 024, FR-005)', () => {
  const cases: readonly (readonly [AppProblem, string])[] = [
    [{ code: 'missing-runtime', missing: 'engine-pack' }, 'Missing game runtime: upload the ftm engine ZIP'],
    [{ code: 'missing-runtime', missing: 'engine-record' }, 'Missing game runtime: the engine "ftm" is not set up in the CMS'],
    [{ code: 'invalid-engine-settings', field: 'userType', reason: 'must be child, parent or both' }, 'Engine settings need fixing: the user type must be child, parent or both'],
    [{ code: 'invalid-engine-settings', field: 'url', reason: 'not an absolute http(s) URL' }, "Engine settings need fixing: the app's address is not an absolute http(s) URL"],
    [{ code: 'missing-book-pack', bookSlug: 'the-fox' }, 'Missing book: upload the "the-fox" book ZIP'],
    [{ code: 'missing-icon', pack: { id: 'l1', kind: 'lang', version: 5 } }, 'Missing icon: upload language pack v5 again with an icon'],
    [{ code: 'pack-not-ready', pack: { id: 'c1', kind: 'core', version: 2 } }, 'Book pack v2 is not ready yet: its files are still being prepared'],
    [{ code: 'other', unknownCode: 'future-thing' }, "Can't be published (future-thing)"],
  ]

  it.each(cases)('says %j as "%s"', (problem, text) => {
    expect(problemText(problem, 'ftm')).toBe(text)
  })

  it('names each pack kind', () => {
    expect((['engine', 'core', 'lang'] as const).map(packKindLabel)).toEqual(['Engine', 'Book', 'Language'])
  })
})
