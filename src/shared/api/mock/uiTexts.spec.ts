import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'

const editor = () => createMockApi({ signedInAs: 'user' })

async function refusal(promise: Promise<unknown>): Promise<{ status: number | null; message: string }> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return { status: error.status, message: error.message }
    throw error
  }
  throw new Error('expected a rejection')
}

const FILE = { 'common.cancel': 'Cancel', 'parent.ofGoalMin': ' of {goal} minutes', 'children.cancel': 'Cancel' }

describe('mock API: UI text review, audit and download (Git Issue #43, piece 2)', () => {
  it('approves a translation without changing its update time; rewording makes it a draft again', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    const made = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    expect(made).toMatchObject({ state: 'draft', approvedAt: null, approvedBy: null })
    const approved = await api.uiTexts.approve(made.id)
    expect(approved).toMatchObject({ state: 'approved', approvedBy: expect.stringContaining('@') as unknown, updatedAt: made.updatedAt })
    expect(approved.approvedAt).not.toBeNull()
    expect(await api.uiTexts.update(made.id, { text: 'Ghairi' })).toMatchObject({ state: 'approved' })
    expect(await api.uiTexts.update(made.id, { text: 'Ghairi sasa' })).toMatchObject({ state: 'draft', approvedAt: null, approvedBy: null })

    const [english] = await api.uiTexts.list('en')
    expect(english?.state).toBeNull()
    expect(await refusal(api.uiTexts.approve(english?.id ?? ''))).toEqual({ status: 400, message: expect.stringMatching(/English needs no approval/) as unknown })
    expect((await refusal(api.uiTexts.approve('nope'))).status).toBe(404)
    const signIn = api.session.signIn
    if (signIn.kind !== 'mock') throw new Error('expected the mock sign-in')
    await signIn.signInAs('contributor')
    expect((await refusal(api.uiTexts.approve(made.id))).status).toBe(403)
  })

  it('marks a translation out of date when the English changes, until it is approved as is or reworded', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    const made = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'parent.ofGoalMin', text: ' ya dakika {goal}' })
    await api.uiTexts.approve(made.id)
    await api.uiTexts.importStrings({ ...FILE, 'parent.ofGoalMin': ' of {goal} min' })
    expect((await api.uiTexts.list('sw'))[0]).toMatchObject({ state: 'outOfDate', sourceText: ' of {goal} minutes' })
    expect(await api.uiTexts.update(made.id, { text: ' ya dakika {goal}' })).toMatchObject({ state: 'outOfDate' })
    expect(await api.uiTexts.approve(made.id)).toMatchObject({ state: 'approved', sourceText: ' of {goal} min' })
    await api.uiTexts.importStrings({ ...FILE, 'parent.ofGoalMin': 'Goal reached' })
    expect((await refusal(api.uiTexts.approve(made.id))).message).toMatch(/\{goal\} isn't in the English/)
    expect(await api.uiTexts.update(made.id, { text: 'Lengo limefikiwa' })).toMatchObject({ state: 'draft', sourceText: 'Goal reached' })
  })

  it('audits every language but English and retired ones, in code order', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    const cancel = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    await api.uiTexts.approve(cancel.id)
    await api.uiTexts.create({ languageCode: 'sw', uiKey: 'children.cancel', text: 'Ghairi' })
    const audit = await api.uiTexts.audit()
    expect(audit).toMatchObject({ sourceLanguage: 'en', total: 3 })
    const codes = audit.languages.map((l) => l.languageCode)
    expect(codes).toEqual([...codes].sort())
    expect(codes).toEqual(expect.arrayContaining(['hi', 'sw', 'zu']))
    expect(codes).not.toContain('en')
    expect(codes).not.toContain('bn')
    expect(audit.languages.find((l) => l.languageCode === 'sw')).toEqual({
      languageCode: 'sw',
      displayName: 'Swahili',
      counts: { missing: 1, draft: 1, outOfDate: 0, approved: 1 },
      keys: { missing: ['parent.ofGoalMin'], draft: ['children.cancel'], outOfDate: [] },
    })
  })

  it('writes a language’s file in the English order: approved translations, the English for the rest', async () => {
    const { api } = editor()
    expect((await refusal(api.uiTexts.exportFile('en'))).status).toBe(409)
    await api.uiTexts.importStrings(FILE)
    const cancel = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    await api.uiTexts.approve(cancel.id)
    await api.uiTexts.create({ languageCode: 'sw', uiKey: 'children.cancel', text: 'Ghairi' })
    await expect(api.uiTexts.exportFile('sw')).resolves.toEqual({
      fileName: 'sw.json',
      text: '{\n  "common.cancel": "Ghairi",\n  "parent.ofGoalMin": " of {goal} minutes",\n  "children.cancel": "Cancel"\n}\n',
    })
    expect((await api.uiTexts.exportFile('en')).text).toBe(`${JSON.stringify(FILE, null, 2)}\n`)
    expect(await refusal(api.uiTexts.exportFile('xx'))).toEqual({ status: 400, message: expect.stringMatching(/Unknown language/) as unknown })
  })
})

describe('mock API: UI text (Git Issue #43)', () => {
  it('previews an import without writing, then imports in the file’s order with the spaces kept', async () => {
    const { api } = editor()
    const preview = await api.uiTexts.previewImport(FILE)
    expect(preview).toMatchObject({ languageCode: 'en', total: 3, unchanged: 0, changed: [], notInFile: [], applied: false })
    expect(preview.added.map((a) => a.uiKey)).toEqual(['common.cancel', 'parent.ofGoalMin', 'children.cancel'])
    expect(await api.uiTexts.list('en')).toEqual([])

    await expect(api.uiTexts.importStrings(FILE)).resolves.toMatchObject({ applied: true })
    const list = await api.uiTexts.list('en')
    expect(list.map((t) => [t.uiKey, t.text])).toEqual([
      ['common.cancel', 'Cancel'],
      ['parent.ofGoalMin', ' of {goal} minutes'],
      ['children.cancel', 'Cancel'],
    ])
    expect(list[1]).toMatchObject({ key: 'en.ui_text.parent-ofgoalmin', sourceText: null, hasAudio: false })
  })

  it('a second import adds, changes and reorders, and keeps the strings the file lacks after the others', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    const report = await api.uiTexts.importStrings({ 'common.back': 'Back', 'children.cancel': 'Cancel', 'common.cancel': 'Cancel it' })
    expect(report).toMatchObject({
      added: [{ uiKey: 'common.back', text: 'Back' }],
      changed: [{ uiKey: 'common.cancel', from: 'Cancel', to: 'Cancel it' }],
      unchanged: 1,
      notInFile: [{ uiKey: 'parent.ofGoalMin', text: ' of {goal} minutes' }],
    })
    expect((await api.uiTexts.list('en')).map((t) => t.uiKey)).toEqual(['common.back', 'children.cancel', 'common.cancel', 'parent.ofGoalMin'])
  })

  it('refuses a file that is not a flat object of keys and texts', async () => {
    const { api } = editor()
    expect((await refusal(api.uiTexts.previewImport({}))).status).toBe(400)
    expect((await refusal(api.uiTexts.previewImport({ 'common.cancel': 3 }))).status).toBe(400)
    expect((await refusal(api.uiTexts.previewImport({ 'common cancel': 'Cancel' }))).status).toBe(400)
    expect((await refusal(api.uiTexts.previewImport({ 'common.cancel': '  ' }))).status).toBe(400)
  })

  it('translates from English, keeping the placeholders, and records the English the translation was made from', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    expect((await refusal(api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.tryAgain', text: 'Jaribu tena' }))).message).toMatch(/English/)
    expect((await refusal(api.uiTexts.create({ languageCode: 'sw', uiKey: 'parent.ofGoalMin', text: ' ya dakika {lengo}' }))).message).toMatch(/\{goal\}/)
    const made = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'parent.ofGoalMin', text: ' ya dakika {goal}' })
    expect(made).toMatchObject({ key: 'sw.ui_text.parent-ofgoalmin', text: ' ya dakika {goal}', sourceText: ' of {goal} minutes' })
    expect((await refusal(api.uiTexts.create({ languageCode: 'sw', uiKey: 'parent.ofGoalMin', text: ' ya {goal}' }))).status).toBe(409)
    expect((await refusal(api.uiTexts.update(made.id, { text: ' ya dakika' }))).status).toBe(400)
  })

  it('refuses to delete an English string that has translations, until they are deleted', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    const [english] = await api.uiTexts.list('en')
    const translation = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    expect(await refusal(api.uiTexts.remove(english?.id ?? ''))).toEqual({ status: 409, message: expect.stringMatching(/1 translation;/) as unknown })
    await api.uiTexts.remove(translation.id)
    await api.uiTexts.remove(english?.id ?? '')
    expect((await api.uiTexts.list('en')).map((t) => t.uiKey)).toEqual(['parent.ofGoalMin', 'children.cancel'])
  })

  it('keeps a recording, serves it as a data URL and removes it', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    const translation = await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    const recorded = await api.uiTexts.uploadAudio(translation.id, new File(['id3'], 'g.mp3', { type: 'audio/mpeg' }))
    expect(recorded.hasAudio).toBe(true)
    expect(api.uiTexts.audioUrl(translation.id)).toMatch(/^data:audio\/mpeg/)
    await api.uiTexts.removeAudio(translation.id)
    expect((await api.uiTexts.list('sw'))[0]?.hasAudio).toBe(false)
  })

  it('lists a translation in the English order and keys UI text as the API does', async () => {
    const { api } = editor()
    await api.uiTexts.importStrings(FILE)
    await api.uiTexts.create({ languageCode: 'sw', uiKey: 'children.cancel', text: 'Ghairi' })
    await api.uiTexts.create({ languageCode: 'sw', uiKey: 'common.cancel', text: 'Ghairi' })
    expect((await api.uiTexts.list('sw')).map((t) => t.uiKey)).toEqual(['common.cancel', 'children.cancel'])
    const added = await api.uiTexts.create({ languageCode: 'en', uiKey: 'common.try_again', text: 'Try again' })
    expect(added.key).toBe('en.ui_text.common-try_again')
  })

  it('refuses (409) to delete a language that has UI text, until the UI text is deleted', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.languages.create({ code: 'xx', displayName: 'X', displayNameNative: '', description: '' })
    await api.uiTexts.importStrings(FILE)
    const translation = await api.uiTexts.create({ languageCode: 'xx', uiKey: 'common.cancel', text: 'Cancel' })
    expect(await refusal(api.languages.remove('xx'))).toEqual({ status: 409, message: expect.stringMatching(/1 UI text/) as unknown })
    await api.uiTexts.remove(translation.id)
    await api.languages.remove('xx')
    expect((await api.languages.list()).map((language) => language.code)).not.toContain('xx')
  })

  it('lets contributors read but not change UI text', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    expect(await api.uiTexts.list('en')).toEqual([])
    expect((await refusal(api.uiTexts.previewImport(FILE))).status).toBe(403)
  })
})
