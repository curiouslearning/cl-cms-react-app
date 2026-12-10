import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { createTransport } from './transport'
import { httpUiTexts } from './uiTexts'

const U = '0b9d7c1e-0000-4000-8000-000000000701'
const uiTextJson = {
  id: U,
  key: 'fr.ui_text.parent-ofgoalmin',
  uiKey: 'parent.ofGoalMin',
  languageCode: 'fr',
  text: ' sur {goal} minutes',
  sourceText: ' of {goal} minutes',
  state: 'draft',
  approvedAt: null,
  approvedBy: null,
  hasAudio: false,
  createdAt: fx.T,
  updatedAt: fx.T,
}
const importJson = {
  languageCode: 'en',
  total: 2,
  added: [{ uiKey: 'common.back', text: 'Back' }],
  changed: [{ uiKey: 'common.cancel', from: 'Cancel', to: 'Cancel it' }],
  unchanged: 0,
  notInFile: [{ uiKey: 'parent.ofGoalMin', text: ' of {goal} minutes' }],
  applied: false,
}
const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  return { fake, uiTexts: httpUiTexts(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}

describe('HTTP UI text (Git Issue #43)', () => {
  it('lists a language, keeping the spaces and the English a translation was made from', async () => {
    const { fake, uiTexts } = setup({ 'GET /api/ui-texts': { json: [uiTextJson, { ...uiTextJson, id: 'x', sourceText: null }] } })
    const list = await uiTexts.list('fr')
    expect(list[0]).toEqual(uiTextJson)
    expect(list.map((t) => t.sourceText)).toEqual([' of {goal} minutes', null])
    expect(fake.calls[0]).toMatchObject({ path: '/api/ui-texts', query: { language: 'fr' } })
  })

  it('sends a text exactly as typed when adding or changing one', async () => {
    const { fake, uiTexts } = setup({ 'POST /api/ui-texts': { status: 201, json: uiTextJson }, [`PATCH /api/ui-texts/${U}`]: { json: uiTextJson } })
    await uiTexts.create({ languageCode: 'fr', uiKey: 'parent.ofGoalMin', text: ' sur {goal} minutes' })
    await uiTexts.update(U, { text: ' en {goal} minutes ' })
    expect(fake.calls.map((c) => c.body)).toEqual([
      { languageCode: 'fr', uiKey: 'parent.ofGoalMin', text: ' sur {goal} minutes' },
      { text: ' en {goal} minutes ' },
    ])
  })

  it('previews and imports the English file wrapped in "strings"', async () => {
    const { fake, uiTexts } = setup({
      'POST /api/ui-texts/import/preview': { json: importJson },
      'POST /api/ui-texts/import': { json: { ...importJson, applied: true } },
    })
    const strings = { 'common.back': 'Back', 'common.cancel': 'Cancel it' }
    await expect(uiTexts.previewImport(strings)).resolves.toEqual(importJson)
    await expect(uiTexts.importStrings(strings)).resolves.toMatchObject({ applied: true })
    expect(fake.calls.map((c) => c.body)).toEqual([{ strings }, { strings }])
  })

  it('approves, reads the audit, and downloads a language’s file exactly as sent (piece 2)', async () => {
    const audit = {
      sourceLanguage: 'en',
      total: 2,
      languages: [
        { languageCode: 'fr', displayName: 'French', counts: { missing: 1, draft: 0, outOfDate: 0, approved: 1 }, keys: { missing: ['common.back'], draft: [], outOfDate: [] } },
      ],
    }
    // A key that looks like a number stays where the API put it: the file isn't decoded and written again.
    const file = '{\n  "common.back": "Retour",\n  "2": "Deux"\n}\n'
    const approved = { ...uiTextJson, state: 'approved', approvedAt: fx.T, approvedBy: 'editor@curiouslearning.org' }
    const { fake, uiTexts } = setup({
      [`POST /api/ui-texts/${U}/approval`]: { json: approved },
      'GET /api/ui-texts/audit': { json: audit },
      'GET /api/ui-texts/export': { text: file, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    })
    await expect(uiTexts.approve(U)).resolves.toEqual(approved)
    await expect(uiTexts.audit()).resolves.toEqual(audit)
    await expect(uiTexts.exportFile('fr')).resolves.toEqual({ fileName: 'fr.json', text: file })
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual([`POST /api/ui-texts/${U}/approval`, 'GET /api/ui-texts/audit', 'GET /api/ui-texts/export'])
    expect(fake.calls[0]?.body).toBeUndefined()
    expect(fake.calls[2]?.query).toEqual({ language: 'fr' })
  })

  it('refuses a UI text whose state it doesn’t know', async () => {
    const { uiTexts } = setup({ 'GET /api/ui-texts': { json: [{ ...uiTextJson, state: 'reviewed' }] } })
    await expect(uiTexts.list('fr')).rejects.toThrow(/unexpected answer/)
  })

  it('deletes, uploads and removes audio, and builds the audio address', async () => {
    const { fake, uiTexts } = setup(
      {
        [`DELETE /api/ui-texts/${U}`]: { status: 204 },
        [`PUT /api/ui-texts/${U}/audio`]: { json: { ...uiTextJson, hasAudio: true } },
        [`DELETE /api/ui-texts/${U}/audio`]: { status: 204 },
      },
      'https://api.test',
    )
    await uiTexts.remove(U)
    await expect(uiTexts.uploadAudio(U, new File(['id3'], 'r.mp3', { type: 'audio/mpeg' }))).resolves.toMatchObject({ hasAudio: true })
    await uiTexts.removeAudio(U)
    expect(fake.calls.map((c) => c.method)).toEqual(['DELETE', 'PUT', 'DELETE'])
    expect(uiTexts.audioUrl(U, '1')).toBe(`https://api.test/api/ui-texts/${U}/audio?v=1`)
  })
})
