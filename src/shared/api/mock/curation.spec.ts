import type { ManifestDraft, ManifestEntry } from '../types'
import { createMockApi } from './createMockApi'

const entry = (e: Partial<ManifestEntry> & Pick<ManifestEntry, 'engineSlug' | 'langCode'>): ManifestEntry => ({
  bookSlug: null,
  channel: 'production',
  pinnedVersion: null,
  title: null,
  userType: null,
  cacheable: true,
  ...e,
})

const draft = (d: Partial<ManifestDraft>): ManifestDraft => ({
  type: 'other',
  name: 'study',
  langCode: null,
  displayName: '',
  displayNameNative: '',
  description: '',
  enabled: true,
  entries: [],
  ...d,
})

/** A controllable clock for the publish simulation. */
function clock(start = '2026-09-30T09:00:00.000Z') {
  let t = new Date(start).getTime()
  return { now: () => new Date(t), advance: (ms: number) => (t += ms) }
}

describe('mock API: manifests', () => {
  it('summarizes manifests with dev and broken counts', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const list = await api.manifests.list()
    expect(list.map((m) => m.name)).toEqual(['English', 'Kiswahili', 'all-development', 'hindi-pilot'])
    expect(list.find((m) => m.name === 'hindi-pilot')).toMatchObject({ entryCount: 2, devEntryCount: 1, brokenEntryCount: 1, devOnly: true })
    expect(list.find((m) => m.name === 'English')).toMatchObject({ devEntryCount: 0, brokenEntryCount: 0 })
  })

  it('resolves entries to packs and reports problems', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const [ok, missingPin, needsCore] = await api.manifests.validate([
      entry({ engineSlug: 'word-garden', bookSlug: 'the-fox', langCode: 'en' }),
      entry({ engineSlug: 'feed-the-monster', langCode: 'en', pinnedVersion: 9 }),
      entry({ engineSlug: 'word-garden', langCode: 'en' }),
    ])
    expect(ok).toMatchObject({ valid: true, development: false, title: 'Word Garden — The Fox — English' })
    expect(ok?.packs.map((p) => p.name)).toEqual(['core', 'book-the-fox', 'lang-en'])
    expect(missingPin?.problems).toEqual(['Pinned version v9 of lang-en is not stored'])
    expect(needsCore?.problems).toContain('Engine "word-garden" requires a core')
  })

  it('picks the latest version of any channel for development entries', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const [prod, dev] = await api.manifests.validate([
      entry({ engineSlug: 'feed-the-monster', langCode: 'en' }),
      entry({ engineSlug: 'feed-the-monster', langCode: 'en', channel: 'development' }),
    ])
    expect(prod?.packs.find((p) => p.name === 'lang-en')?.version).toBe(1)
    expect(dev?.packs.find((p) => p.name === 'lang-en')?.version).toBe(2)
    expect(dev?.development).toBe(true)
  })

  it('creates, updates and deletes a manifest', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const created = await api.manifests.create(draft({ name: ' study ', entries: [entry({ engineSlug: 'feed-the-monster', langCode: 'sw' })] }))
    expect(created.manifest).toMatchObject({ name: 'study', updatedBy: 'editor@curiouslearning.org' })
    expect(created.resolved).toHaveLength(1)
    const updated = await api.manifests.update(created.manifest.id, draft({ name: 'study-2', enabled: false }))
    expect(updated.manifest).toMatchObject({ name: 'study-2', enabled: false, entries: [] })
    await api.manifests.remove(created.manifest.id)
    await expect(api.manifests.get(created.manifest.id)).rejects.toMatchObject({ status: 404 })
  })

  it('enforces the language manifest rules', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.manifests.create(draft({ name: '' }))).rejects.toThrow('Missing name')
    await expect(api.manifests.create(draft({ type: 'language', name: 'x' }))).rejects.toThrow('need a language code')
    await expect(api.manifests.create(draft({ type: 'language', name: 'x', langCode: 'en' }))).rejects.toThrow('already exists')
    await expect(
      api.manifests.create(draft({ type: 'language', name: 'Hindi', langCode: 'hi', entries: [entry({ engineSlug: 'feed-the-monster', langCode: 'en' })] })),
    ).rejects.toThrow('does not match')
  })

  it('protects the all-development manifest', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await expect(api.manifests.update('mf-all-development', draft({ name: 'all-development' }))).rejects.toThrow('protected')
    await expect(api.manifests.remove('mf-all-development')).rejects.toThrow('protected')
  })

  it('points users at all-development when their auto-add manifest is deleted', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.manifests.remove('mf-hindi-pilot')
    const reviewer = (await api.users.list()).find((u) => u.email === 'reviewer@partner.org')
    expect(reviewer?.autoAddManifest).toBe('mf-all-development')
  })
})

describe('mock API: publish', () => {
  it('reports a PUBLIC bucket behind the CMS bucket in the seed', async () => {
    const c = clock()
    const { api } = createMockApi({ signedInAs: 'user', now: c.now })
    const status = await api.publish.status()
    expect(status.rebuild).toMatchObject({ state: 'current', completionId: 12 })
    expect(status.publish).toMatchObject({ state: 'succeeded', intendedRevision: 12, representedRevision: 10 })
    expect(status.daysSincePublish).toBe(3)
  })

  it('runs a reconciliation after each mutation and settles it over time', async () => {
    const c = clock()
    const { api } = createMockApi({ signedInAs: 'user', now: c.now, rebuildMs: 1000 })
    await api.content.updateNotes('item-002', 'x')
    expect((await api.publish.status()).rebuild).toMatchObject({ state: 'running', running: true, requestId: 13, completionId: 12 })
    c.advance(1000)
    expect((await api.publish.status()).rebuild).toMatchObject({ state: 'current', completionId: 13 })
  })

  it('publishes the CMS revision to PUBLIC after the publish duration', async () => {
    const c = clock()
    const { api } = createMockApi({ signedInAs: 'user', now: c.now, publishMs: 3000 })
    await api.publish.publish()
    expect((await api.publish.status()).publish).toMatchObject({ state: 'running', runningRevision: 12 })
    c.advance(3000)
    const status = await api.publish.status()
    expect(status.publish).toMatchObject({ state: 'succeeded', representedRevision: 12 })
    expect(status.daysSincePublish).toBe(0)
    expect(status.publish.lastResult?.ok).toBe(true)
  })

  it('can simulate a failed publish', async () => {
    const c = clock()
    const { api, controls } = createMockApi({ signedInAs: 'user', now: c.now, publishMs: 10 })
    controls.failNextPublish('R2 credentials rejected')
    await api.publish.publish()
    c.advance(10)
    expect((await api.publish.status()).publish).toMatchObject({ state: 'failed', error: 'R2 credentials rejected', representedRevision: 10 })
  })

  it('lists changes since the last publish', async () => {
    const { api } = createMockApi({ signedInAs: 'user', now: () => new Date('2026-09-30T09:00:00.000Z') })
    const { since, changes } = await api.publish.changes()
    expect(since).toBe('2026-09-27T09:00:00.000Z')
    expect(changes?.uploaded.map((u) => u.label)).toEqual([
      'engine feed-the-monster v2',
      'lang feed-the-monster/en v2',
      'core word-garden/big-tree v1',
      'lang word-garden/big-tree/en v1',
    ])
    expect(changes?.manifests.map((m) => m.name)).toEqual(['all-development', 'English'])
    expect(changes?.languages.map((l) => l.code)).toEqual(['zu'])
  })

  it('does not let contributors publish', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.publish.publish()).rejects.toMatchObject({ status: 403 })
  })
})

describe('mock API: tokens', () => {
  it('creates a token that is shown once and listed by its last four characters', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const created = await api.tokens.create({ name: ' ci ', permission: 'edit' })
    expect(created.token).toMatch(/^crmcp_[0-9a-f]{48}$/)
    expect(created.record).toMatchObject({ name: 'ci', last4: created.token.slice(-4), ownerEmail: 'editor@curiouslearning.org' })
    expect((await api.tokens.listOwn()).map((t) => t.name)).toEqual(['laptop', 'ci'])
  })

  it('validates names and contributor permissions', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    await expect(api.tokens.create({ name: '  ', permission: 'upload' })).rejects.toThrow('1–100')
    await expect(api.tokens.create({ name: 'x', permission: 'edit' })).rejects.toMatchObject({ status: 403 })
  })

  it('deletes only your own tokens, while admins can delete any', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    await expect(api.tokens.removeOwn('tok-1')).rejects.toMatchObject({ status: 404 })
    await expect(api.tokens.listAll()).rejects.toMatchObject({ status: 403 })
    controls.signInAs('admin')
    expect((await api.tokens.listAll()).map((t) => t.ownerEmail)).toEqual([
      'admin@curiouslearning.org',
      'admin@curiouslearning.org',
      'contributor@curiouslearning.org',
      'editor@curiouslearning.org',
    ])
    await api.tokens.removeAny('tok-3')
    expect((await api.tokens.listAll()).some((t) => t.id === 'tok-3')).toBe(false)
  })
})

describe('mock API: users', () => {
  it('gives every user a distinct stable id (spec 047, US3)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.users.add({ email: 'new@example.org', note: '', role: 'user' })
    const users = await api.users.list()
    const ids = users.map((u) => u.id)
    expect(ids.every((id) => /^[0-9a-f-]{36}$/.test(id))).toBe(true)
    expect(new Set(ids).size).toBe(users.length)
    expect(users.find((u) => u.email === 'new@example.org')?.createdAt).toEqual(expect.any(String))
  })

  it('adds, updates and removes allowed users (admin only)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.users.add({ email: ' New@Example.org ', note: 'Tester', role: 'contributor' })
    expect((await api.users.list()).find((u) => u.email === 'new@example.org')).toMatchObject({
      role: 'contributor',
      note: 'Tester',
      autoAddManifest: 'mf-all-development',
      addedBy: 'admin@curiouslearning.org',
    })
    expect(await api.users.update('new@example.org', { role: 'user', autoAddManifest: 'mf-en' })).toMatchObject({ role: 'user', autoAddManifest: 'mf-en' })
    await expect(api.users.update('new@example.org', { autoAddManifest: 'nope' })).rejects.toThrow('Unknown manifest')
    await api.users.remove('new@example.org')
    expect((await api.users.list()).some((u) => u.email === 'new@example.org')).toBe(false)
  })

  it('deactivates a user and brings the same account back when the email is added again (spec 047, US1, US2)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const before = (await api.users.list()).find((u) => u.email === 'reviewer@partner.org')
    await api.users.remove('reviewer@partner.org')
    expect((await api.users.list()).some((u) => u.email === 'reviewer@partner.org')).toBe(false)
    expect(controls.db.users.some((u) => u.email === 'reviewer@partner.org')).toBe(false)
    await api.users.add({ email: 'Reviewer@Partner.org', note: 'Back again', role: 'contributor' })
    expect((await api.users.list()).find((u) => u.email === 'reviewer@partner.org')).toMatchObject({
      id: before?.id,
      role: 'contributor',
      note: 'Back again',
      addedBy: 'admin@curiouslearning.org',
    })
  })

  it('refuses to add an active email again (409) and leaves the user as they were (spec 047, US2)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const before = (await api.users.list()).find((u) => u.email === 'reviewer@partner.org')
    await expect(api.users.add({ email: 'reviewer@partner.org', note: '', role: 'admin' })).rejects.toMatchObject({ status: 409 })
    expect((await api.users.list()).find((u) => u.email === 'reviewer@partner.org')).toEqual(before)
  })

  it('answers 404 for a deactivated or unknown email, and 400 when admins deactivate themselves (spec 047)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await api.users.remove('reviewer@partner.org')
    await expect(api.users.remove('reviewer@partner.org')).rejects.toMatchObject({ status: 404 })
    await expect(api.users.update('reviewer@partner.org', { role: 'admin' })).rejects.toMatchObject({ status: 404 })
    await expect(api.users.remove('nobody@example.org')).rejects.toMatchObject({ status: 404 })
    await expect(api.users.remove('admin@curiouslearning.org')).rejects.toMatchObject({ status: 400 })
  })

  it('refuses Google sign-in for a deactivated user (spec 047)', async () => {
    const { api, controls } = createMockApi({ provider: 'firebase', signedInAs: 'admin' })
    await api.users.remove('reviewer@partner.org')
    await api.session.signOut()
    controls.nextGoogleSignIn({ email: 'reviewer@partner.org' })
    if (api.session.signIn.kind !== 'google') throw new Error('expected Google sign-in')
    await expect(api.session.signIn.signIn()).rejects.toMatchObject({ status: 403 })
  })

  it('rejects an empty email and non-admins', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    await expect(api.users.add({ email: ' ', note: '', role: 'user' })).rejects.toThrow('Missing email')
    controls.signInAs('user')
    await expect(api.users.list()).rejects.toMatchObject({ status: 403 })
  })
})
