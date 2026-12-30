import { createMockApi } from './createMockApi'

describe('mock API: tokens', () => {
  it('creates a token that is shown once and listed by its last four characters', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const created = await api.tokens.create({ name: ' ci ', permission: 'edit' })
    expect(created.token).toMatch(/^crmcp_[0-9a-f]{48}$/)
    expect(created.record).toMatchObject({ name: 'ci', last4: created.token.slice(-4), ownerEmail: 'editor@curiouslearning.org' })
    expect((await api.tokens.listOwn()).map((t) => t.name)).toEqual(['laptop', 'ci'])
  })

  it('makes a token expire 90 days after it is created, as the API does (contract McpToken.expiresAt)', async () => {
    // A clock that moves at every reading: both times come from one (Git Issue 181).
    let time = Date.UTC(2026, 11, 29)
    const { api } = createMockApi({ signedInAs: 'user', now: () => new Date((time += 1)) })
    const { record } = await api.tokens.create({ name: 'ci', permission: 'upload' })
    expect(Date.parse(record.expiresAt) - Date.parse(record.createdAt)).toBe(90 * 24 * 60 * 60 * 1000)
    for (const token of await api.tokens.listOwn()) expect(token.expiresAt).toEqual(expect.any(String))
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
      addedBy: 'admin@curiouslearning.org',
    })
    expect(await api.users.update('new@example.org', { role: 'user', expectedRole: 'contributor' })).toMatchObject({ role: 'user' })
    await api.users.remove('new@example.org')
    expect((await api.users.list()).find((u) => u.email === 'new@example.org')).toMatchObject({ status: 'deactivated' })
  })

  it('keeps a reviewer\'s languages, clears them for staff, and refuses them for staff or an unknown one (Git Issue 61)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const email = 'juma@partner.org'
    await expect(api.users.add({ email, note: '', role: 'user', reviewLanguages: ['sw'] })).rejects.toMatchObject({ status: 400 })
    await expect(api.users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['xx'] })).rejects.toMatchObject({ status: 400 })
    await api.users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['sw'] })
    expect(await api.users.update(email, { role: 'game-reviewer', expectedRole: 'asset-reviewer' })).toMatchObject({ reviewLanguages: ['sw'] })
    expect(await api.users.update(email, { reviewLanguages: ['en'], expectedRole: 'game-reviewer' })).toMatchObject({ role: 'game-reviewer', reviewLanguages: ['en'] })
    expect(await api.users.update(email, { role: 'user', expectedRole: 'game-reviewer' })).toMatchObject({ reviewLanguages: [] })
  })

  it('ends the tokens of staff made a reviewer and of a reviewer made staff, and trusts no list left on staff (Git Issue 61)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const email = 'reviewer@partner.org'
    const index = controls.db.users.findIndex((u) => u.email === email)
    const staff = controls.db.users[index]
    const token = controls.db.tokens[0]
    if (!staff || !token) throw new Error('the mock has no such user or no token')
    controls.db.users[index] = { ...staff, reviewLanguages: ['sw'] }
    const tokens = () => controls.db.tokens.filter((t) => t.ownerEmail === email)
    controls.db.tokens.push({ ...token, id: 'before', ownerEmail: email })
    expect(await api.users.update(email, { role: 'asset-reviewer', expectedRole: 'user' })).toMatchObject({ reviewLanguages: [] })
    expect(tokens()).toEqual([])
    controls.db.tokens.push({ ...token, id: 'left-over', ownerEmail: email })
    await api.users.update(email, { role: 'game-reviewer', expectedRole: 'asset-reviewer' })
    expect(tokens()).toHaveLength(1)
    await api.users.update(email, { role: 'user', expectedRole: 'game-reviewer' })
    expect(tokens()).toEqual([])
  })

  it('refuses a change made on a page that showed another role (Git Issue 61)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const email = 'reviewer@partner.org'
    await expect(api.users.update(email, { role: 'admin', expectedRole: 'contributor' })).rejects.toMatchObject({ status: 409 })
    expect((await api.users.list()).find((u) => u.email === email)?.role).toBe('user')
    expect(await api.users.update(email, { role: 'contributor', expectedRole: 'user' })).toMatchObject({ role: 'contributor' })
  })

  it('refuses languages chosen on a page that showed others, in any order (Git Issue 61)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const email = 'juma@partner.org'
    await api.users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['sw'] })
    await expect(api.users.update(email, { reviewLanguages: ['sw', 'en'], expectedRole: 'asset-reviewer', expectedReviewLanguages: ['sw', 'en'] })).rejects.toMatchObject({ status: 409 })
    expect((await api.users.list()).find((u) => u.email === email)?.reviewLanguages).toEqual(['sw'])
    await api.users.update(email, { reviewLanguages: ['sw', 'en'], expectedRole: 'asset-reviewer', expectedReviewLanguages: ['sw'] })
    expect(await api.users.update(email, { reviewLanguages: [], expectedRole: 'asset-reviewer', expectedReviewLanguages: ['en', 'sw'] })).toMatchObject({ reviewLanguages: [] })
  })

  it('takes a deleted language from every reviewer (Git Issue 61)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const email = 'juma@partner.org'
    await api.languages.create({ code: 'de', displayName: 'German', displayNameNative: '', description: '' })
    await api.users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['sw', 'de'] })
    await api.languages.remove('de')
    await api.languages.create({ code: 'de', displayName: 'German', displayNameNative: '', description: '' })
    expect((await api.users.list()).find((u) => u.email === email)?.reviewLanguages).toEqual(['sw'])
  })

  it('gives nobody a reviewer role while the server has reviewers switched off, and still takes one out (Git Issue 61)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const email = 'juma@partner.org'
    const refused = { status: 400, message: 'Reviewer accounts are not switched on in this environment' }
    await api.users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['sw', 'en'] })
    controls.db.reviewersEnabled = false
    await expect(api.users.add({ email: 'new@partner.org', note: '', role: 'asset-reviewer' })).rejects.toMatchObject(refused)
    await expect(api.users.update('reviewer@partner.org', { role: 'game-reviewer', expectedRole: 'user' })).rejects.toMatchObject(refused)
    expect(await api.users.update(email, { reviewLanguages: ['sw'], expectedRole: 'asset-reviewer' })).toMatchObject({ reviewLanguages: ['sw'] })
    await expect(api.users.update(email, { reviewLanguages: ['sw', 'en'], expectedRole: 'asset-reviewer' })).rejects.toMatchObject(refused)
    await expect(api.users.update(email, { reviewLanguages: ['en'], expectedRole: 'asset-reviewer' })).rejects.toMatchObject(refused)
    expect(await api.users.update(email, { reviewLanguages: [], expectedRole: 'asset-reviewer' })).toMatchObject({ role: 'asset-reviewer', reviewLanguages: [] })
    expect(await api.users.update(email, { role: 'user', expectedRole: 'asset-reviewer' })).toMatchObject({ role: 'user' })
    controls.signInAs('admin')
    expect(controls.db.session.user).not.toHaveProperty('canAddReviewers')
  })

  it('lists active and deactivated users together by email, each with its status (Git Issue 117)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const users = await api.users.list()
    expect(users.map((u) => u.email)).toEqual([...users.map((u) => u.email)].sort((a, b) => a.localeCompare(b)))
    expect(users.find((u) => u.email === 'former@partner.org')).toMatchObject({ status: 'deactivated', deactivatedAt: expect.any(String) })
    expect(users.find((u) => u.email === 'reviewer@partner.org')).toMatchObject({ status: 'active', deactivatedAt: null })
  })

  it('deactivates a user and brings the same account back when the email is added again (spec 047, US1, US2)', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const before = (await api.users.list()).find((u) => u.email === 'reviewer@partner.org')
    await api.users.remove('reviewer@partner.org')
    // Still listed (Git Issue 117), now deactivated with when, and off the allowlist sign-in reads.
    expect((await api.users.list()).find((u) => u.email === 'reviewer@partner.org')).toMatchObject({
      id: before?.id,
      status: 'deactivated',
      deactivatedAt: expect.any(String),
    })
    expect(controls.db.users.some((u) => u.email === 'reviewer@partner.org')).toBe(false)
    await api.users.add({ email: 'Reviewer@Partner.org', note: 'Back again', role: 'contributor' })
    const back = (await api.users.list()).filter((u) => u.email === 'reviewer@partner.org')
    expect(back).toHaveLength(1)
    expect(back[0]).toMatchObject({
      id: before?.id,
      role: 'contributor',
      note: 'Back again',
      addedBy: 'admin@curiouslearning.org',
      status: 'active',
      deactivatedAt: null,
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
    await expect(api.users.update('reviewer@partner.org', { role: 'admin', expectedRole: 'user' })).rejects.toMatchObject({ status: 404 })
    await expect(api.users.remove('nobody@example.org')).rejects.toMatchObject({ status: 404 })
    await expect(api.users.remove('admin@curiouslearning.org')).rejects.toMatchObject({ status: 400 })
  })

  it('refuses an admin\'s change of their own role away from admin (400), as the API does, and keeps it', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    await expect(api.users.update('admin@curiouslearning.org', { role: 'user', expectedRole: 'admin' })).rejects.toMatchObject({
      status: 400,
      message: 'You cannot change your own admin role',
    })
    expect((await api.users.list()).find((u) => u.email === 'admin@curiouslearning.org')).toMatchObject({ role: 'admin' })
    expect(await api.users.update('admin@curiouslearning.org', { role: 'admin', expectedRole: 'admin' })).toMatchObject({ role: 'admin' })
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
