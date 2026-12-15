import { fakeFetch } from '@/test/fakeFetch'

import { httpRequirements } from './requirements'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, requirements: httpRequirements(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

const answer = {
  langCode: 'en',
  published: true,
  assets: [
    { key: 'en.grapheme.a', type: 'grapheme', size: 1300 },
    { key: 'en.word.cat', type: 'word', size: null },
  ],
  estimate: { bytes: 1300, unknownSizes: 1, note: 'Library assets only.' },
  apps: [
    {
      appId: 'ftm::en',
      engine: 'ftm',
      book: null,
      title: 'Feed The Monster',
      status: 'blocking',
      message: null,
      rules: [
        {
          key: 'letters',
          label: 'Letters with their sounds',
          assetType: 'grapheme',
          needed: 2,
          matching: 2,
          passing: 1,
          short: 1,
          status: 'blocking',
          note: null,
          failing: [{ key: 'en.grapheme.q', text: 'q', failed: [{ type: 'audioRequired', severity: 'blocking', measured: null }] }],
        },
      ],
    },
    { appId: 'crwp:the-cat::en', engine: 'crwp', book: 'the-cat', title: 'The Cat', status: 'check-failed', message: 'Unknown book', rules: [] },
  ],
}

describe('HTTP language assets (CLT-130)', () => {
  it("reads a language's asset set, estimate and app checks from GET /api/languages/{code}/assets", async () => {
    const { fake, requirements } = setup({ 'GET /api/languages/en/assets': { json: answer } })
    await expect(requirements.languageAssets('en')).resolves.toEqual(answer)
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['GET /api/languages/en/assets'])
  })

  it('encodes the language code in the path', async () => {
    const { fake, requirements } = setup({ 'GET /api/languages/pt%20br/assets': { json: { ...answer, langCode: 'pt br' } } })
    await requirements.languageAssets('pt br')
    expect(fake.calls.map((c) => c.path)).toEqual(['/api/languages/pt%20br/assets'])
  })

  it('refuses an answer with an unknown app status', async () => {
    const bad = { ...answer, apps: [{ ...answer.apps[1], status: 'maybe' }] }
    const { requirements } = setup({ 'GET /api/languages/en/assets': { json: bad } })
    await expect(requirements.languageAssets('en')).rejects.toThrow()
  })
})

// Git Issue #75: every requirements call the screens that stay use, read as the API answers it.
const GAME = { engineSlug: 'ftm', coreSlug: null }
const BOOK = { engineSlug: 'crwp', coreSlug: 'my family' }
const rule = {
  key: 'letters',
  label: 'Letters with their sounds',
  assetType: 'grapheme',
  filter: { tag: 'core' },
  minCount: 20,
  allMustPass: true,
  validations: [
    { type: 'audioRequired', severity: 'blocking' },
    { type: 'maxTextLength', severity: 'warning', max: 12 },
    { type: 'maxStones', severity: 'warning', max: 6 },
  ],
}
const versionFields = {
  engineSlug: 'ftm',
  coreSlug: null,
  revision: 2,
  note: 'More letters',
  source: 'admin',
  active: true,
  savedAt: '2026-12-01T10:00:00.000Z',
  savedBy: 'admin@curiouslearning.org',
}
const version = { ...versionFields, rules: [rule] }
const checkAnswer = {
  engineSlug: 'ftm',
  coreSlug: null,
  languageCode: 'en',
  engineList: { revision: null, source: 'dry-run' },
  coreList: null,
  status: 'blocking',
  rules: [
    {
      key: 'letters',
      label: 'Letters with their sounds',
      assetType: 'grapheme',
      needed: 20,
      allMustPass: true,
      matching: 2,
      passing: 1,
      short: 19,
      status: 'blocking',
      failures: [{ id: 'g1', key: 'en.grapheme.q', text: 'q', failed: [{ type: 'audioRequired', severity: 'blocking', measured: null }] }],
      origin: 'engine',
      replaces: false,
      note: null,
    },
  ],
}
const calls = (fake: ReturnType<typeof fakeFetch>) => fake.calls.map((c) => `${c.method} ${c.path}`)

describe('HTTP requirements lists (Git Issue #75)', () => {
  it('reads the list in use from GET /api/requirements/{engine}', async () => {
    const list = { engineSlug: 'ftm', coreSlug: null, revision: null, source: 'built-in', note: '', rules: [rule], savedAt: null, savedBy: null }
    const { fake, requirements } = setup({ 'GET /api/requirements/ftm': { json: list } })
    await expect(requirements.get(GAME)).resolves.toEqual(list)
    expect(calls(fake)).toEqual(['GET /api/requirements/ftm'])
  })

  it('reads the versions, unwrapped from { versions }', async () => {
    const summary = { ...versionFields, ruleCount: 4 }
    const { fake, requirements } = setup({ 'GET /api/requirements/ftm/versions': { json: { versions: [summary] } } })
    await expect(requirements.versions(GAME)).resolves.toEqual([summary])
    expect(calls(fake)).toEqual(['GET /api/requirements/ftm/versions'])
  })

  it('reads one version with its rules', async () => {
    const { fake, requirements } = setup({ 'GET /api/requirements/ftm/versions/2': { json: version } })
    await expect(requirements.version(GAME, 2)).resolves.toEqual(version)
    expect(calls(fake)).toEqual(['GET /api/requirements/ftm/versions/2'])
  })

  it('saves with only the note, the rules and the base revision', async () => {
    const { fake, requirements } = setup({ 'POST /api/requirements/ftm': { json: version } })
    const input = { note: 'More letters', rules: [rule], baseRevision: 1, extra: 'not sent' } as unknown as Parameters<
      typeof requirements.save
    >[1]
    await expect(requirements.save(GAME, input)).resolves.toEqual(version)
    expect(calls(fake)).toEqual(['POST /api/requirements/ftm'])
    expect(fake.calls[0]?.body).toEqual({ note: 'More letters', rules: [rule], baseRevision: 1 })
  })

  it('activates a version with POST …/versions/{n}/activate', async () => {
    const { fake, requirements } = setup({ 'POST /api/requirements/ftm/versions/2/activate': { json: version } })
    await expect(requirements.activate(GAME, 2)).resolves.toEqual(version)
    expect(calls(fake)).toEqual(['POST /api/requirements/ftm/versions/2/activate'])
  })

  it('reads the change log, unwrapped from { entries }, with saved and activated entries', async () => {
    const entries = [
      { action: 'activated', at: '2026-12-02T10:00:00.000Z', by: 'admin@x.org', revision: 2, previousRevision: 1 },
      { action: 'activated', at: '2026-12-01T11:00:00.000Z', by: 'admin@x.org', revision: 1, previousRevision: null },
      { action: 'saved', at: '2026-12-01T10:00:00.000Z', by: 'admin@x.org', revision: 1, source: 'package', note: '' },
    ]
    const { fake, requirements } = setup({ 'GET /api/requirements/ftm/log': { json: { entries } } })
    await expect(requirements.log(GAME)).resolves.toEqual(entries)
    expect(calls(fake)).toEqual(['GET /api/requirements/ftm/log'])
  })

  it("checks a language against the lists in use with GET …/check?language= (the activity library's check path)", async () => {
    const { fake, requirements } = setup({ 'GET /api/requirements/ftm/check': { json: checkAnswer } })
    await expect(requirements.check(GAME, 'zu')).resolves.toEqual(checkAnswer)
    expect(calls(fake)).toEqual(['GET /api/requirements/ftm/check'])
    expect(fake.calls[0]?.query).toEqual({ language: 'zu' })
  })

  it("checks a book's lists under …/cores/{book}/check, both slugs encoded", async () => {
    const answer = { ...checkAnswer, engineSlug: 'crwp', coreSlug: 'my family', coreList: { revision: 1, source: 'admin' } }
    const { fake, requirements } = setup({ 'GET /api/requirements/crwp/cores/my%20family/check': { json: answer } })
    await expect(requirements.check(BOOK, 'zu')).resolves.toEqual(answer)
    expect(fake.calls.map((c) => c.path)).toEqual(['/api/requirements/crwp/cores/my%20family/check'])
  })

  it('dry-runs unsaved rules against a language with POST …/dry-run', async () => {
    const { fake, requirements } = setup({ 'POST /api/requirements/ftm/dry-run': { json: checkAnswer } })
    const rules = [{ ...rule, validations: [] }] as unknown as Parameters<typeof requirements.dryRun>[2]
    await expect(requirements.dryRun(GAME, 'en', rules)).resolves.toEqual(checkAnswer)
    expect(fake.calls[0]?.body).toEqual({ language: 'en', rules })
  })

  it('imports a parsed file as the body of POST …/import', async () => {
    const imported = { ...version, source: 'import', active: false, created: true }
    const { fake, requirements } = setup({ 'POST /api/requirements/ftm/import': { json: imported } })
    const file = { formatVersion: 1, rules: [rule] }
    await expect(requirements.importFile(GAME, file)).resolves.toEqual(imported)
    expect(calls(fake)).toEqual(['POST /api/requirements/ftm/import'])
    expect(fake.calls[0]?.body).toEqual(file)
  })

  it("puts a book's list under …/cores/{book}, both slugs encoded", async () => {
    const book = { ...versionFields, engineSlug: 'crwp', coreSlug: 'my family', ruleCount: 1 }
    const { fake, requirements } = setup({ 'GET /api/requirements/crwp/cores/my%20family/versions': { json: { versions: [book] } } })
    await expect(requirements.versions(BOOK)).resolves.toEqual([book])
    expect(fake.calls.map((c) => c.path)).toEqual(['/api/requirements/crwp/cores/my%20family/versions'])
  })

  it('fills in what the API may leave out: allMustPass false, no filter fields, replaces false, no note', async () => {
    const bare = { ...rule, filter: {}, allMustPass: undefined }
    const { requirements } = setup({ 'GET /api/requirements/ftm/versions/2': { json: { ...version, rules: [bare] } } })
    const read = await requirements.version(GAME, 2)
    expect(read.rules[0]?.allMustPass).toBe(false)
    expect(read.rules[0]?.filter).toEqual({})
    const ruleResult = { ...checkAnswer.rules[0], replaces: undefined, note: undefined }
    const dry = setup({ 'POST /api/requirements/ftm/dry-run': { json: { ...checkAnswer, rules: [ruleResult] } } })
    const checked = await dry.requirements.dryRun(GAME, 'en', [])
    expect(checked.rules[0]).toMatchObject({ replaces: false, note: null })
  })

  it.each([
    ['an unknown source', { ...version, source: 'robot' }],
    ['an unknown validation type', { ...version, rules: [{ ...rule, validations: [{ type: 'maxWidth', severity: 'warning', max: 3 }] }] }],
    ['an unknown severity', { ...version, rules: [{ ...rule, validations: [{ type: 'audioRequired', severity: 'fatal' }] }] }],
  ])('refuses a version with %s', async (_name, answer) => {
    const { requirements } = setup({ 'GET /api/requirements/ftm/versions/2': { json: answer } })
    await expect(requirements.version(GAME, 2)).rejects.toThrow()
  })

  it('refuses a change-log entry with an unknown action', async () => {
    const { requirements } = setup({
      'GET /api/requirements/ftm/log': { json: { entries: [{ action: 'deleted', at: 'x', by: 'y', revision: 1 }] } },
    })
    await expect(requirements.log(GAME)).rejects.toThrow()
  })
})
