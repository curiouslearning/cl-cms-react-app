import { createMockApi } from './createMockApi'

/** The mock signed in as an editor, with an open group and a Swahili study manifest. */
async function setup() {
  const mock = createMockApi({ signedInAs: 'user' })
  const { api } = mock
  const group = await api.groups.create({ code: 'arm-a', name: 'Arm A' })
  const study = await api.gameManifests.create({ purpose: 'study', langCode: 'sw', name: 'Swahili study' })
  return { ...mock, group, study }
}

describe('mock groups (Git Issue 65, API DEVSPEC 43)', () => {
  it('lists open groups first, then by name', async () => {
    const { api } = await setup()
    expect((await api.groups.list()).map((g) => [g.name, g.status])).toEqual([
      ['Arm A', 'open'],
      ['Pilot schools, north', 'open'],
      ['Reading trial 2025', 'closed'],
    ])
  })

  it('creates a group at version 1, and refuses a code any group has, open or closed, or one that is not a code', async () => {
    const { api, group } = await setup()
    expect(group).toMatchObject({ code: 'arm-a', name: 'Arm A', description: '', status: 'open', version: 1, manifests: [] })
    for (const code of ['pilot-north', 'reading-2025']) {
      await expect(api.groups.create({ code, name: 'X' })).rejects.toMatchObject({ status: 409, code: 'GROUP_CODE_TAKEN' })
    }
    await expect(api.groups.create({ code: 'Arm A', name: 'X' })).rejects.toMatchObject({ status: 400 })
    await expect(api.groups.create({ code: 'arm-b', name: ' ' })).rejects.toMatchObject({ status: 400 })
  })

  it('gives a manifest, replaces it for the same language, and takes it away, raising the version', async () => {
    const { api, group, study } = await setup()
    const given = await api.groups.give(group.id, study.id, 1)
    expect(given).toMatchObject({ version: 2, manifests: [{ langCode: 'sw', manifestId: study.id, name: 'Swahili study', purpose: 'study', state: 'development' }] })
    await expect(api.groups.give(group.id, study.id, 2)).resolves.toMatchObject({ version: 2 })
    const other = await api.gameManifests.create({ purpose: 'pilot', langCode: 'sw', name: 'Swahili pilot' })
    await expect(api.groups.give(group.id, other.id, 2)).resolves.toMatchObject({ version: 3, manifests: [{ manifestId: other.id }] })
    await expect(api.groups.take(group.id, study.id, 3)).rejects.toMatchObject({ status: 404 })
    await expect(api.groups.take(group.id, other.id, 3)).resolves.toMatchObject({ version: 4, manifests: [] })
  })

  it('refuses a language manifest and an unknown manifest or group', async () => {
    const { api, group, study } = await setup()
    const language = (await api.gameManifests.list()).find((m) => m.purpose === 'language')
    await expect(api.groups.give(group.id, language?.id ?? '', 1)).rejects.toMatchObject({ status: 422, code: 'LANGUAGE_PURPOSE' })
    const unknown = '91000000-0000-4000-8000-00000000ffff'
    await expect(api.groups.give(group.id, unknown, 1)).rejects.toMatchObject({ status: 404 })
    await expect(api.groups.give(unknown, study.id, 1)).rejects.toMatchObject({ status: 404 })
    await expect(api.groups.get(unknown)).rejects.toMatchObject({ status: 404 })
  })

  it('answers 400 to an id that is not a UUID, as the API does', async () => {
    const { api, group, study } = await setup()
    await expect(api.groups.get('nope')).rejects.toMatchObject({ status: 400 })
    await expect(api.groups.update('nope', { name: 'B' }, 1)).rejects.toMatchObject({ status: 400 })
    await expect(api.groups.give('nope', study.id, 1)).rejects.toMatchObject({ status: 400 })
    await expect(api.groups.take(group.id, 'nope', 1)).rejects.toMatchObject({ status: 400 })
  })

  it('refuses an old version first, then any change of a closed group but reopening it', async () => {
    const { api, group, study } = await setup()
    await api.groups.give(group.id, study.id, 1)
    await expect(api.groups.update(group.id, { name: 'B' }, 1)).rejects.toMatchObject({ status: 409, code: 'GROUP_CHANGED', details: { version: 2 } })
    const closed = await api.groups.update(group.id, { status: 'closed' }, 2)
    expect(closed).toMatchObject({ status: 'closed', version: 3, manifests: [{ manifestId: study.id }] })
    await expect(api.groups.update(group.id, { name: 'B' }, 3)).rejects.toMatchObject({ status: 409, code: 'GROUP_CLOSED' })
    await expect(api.groups.take(group.id, study.id, 3)).rejects.toMatchObject({ code: 'GROUP_CLOSED' })
    await expect(api.groups.update(group.id, { status: 'open' }, 3)).resolves.toMatchObject({ status: 'open', version: 4 })
  })

  it('answers a closed group as the API does: 200 when nothing would change, 404 for a manifest it does not list', async () => {
    const { api, group, study } = await setup()
    await api.groups.give(group.id, study.id, 1)
    await api.groups.update(group.id, { status: 'closed' }, 2)
    await expect(api.groups.update(group.id, { name: 'Arm A', status: 'closed' }, 3)).resolves.toMatchObject({ status: 'closed', version: 3 })
    await expect(api.groups.give(group.id, study.id, 3)).resolves.toMatchObject({ version: 3 })
    const other = await api.gameManifests.create({ purpose: 'pilot', langCode: 'sw', name: 'Swahili pilot' })
    await expect(api.groups.take(group.id, other.id, 3)).rejects.toMatchObject({ status: 404 })
    await expect(api.groups.give(group.id, other.id, 3)).rejects.toMatchObject({ status: 409, code: 'GROUP_CLOSED' })
  })

  it('keeps a manifest a group lists: its delete is refused, naming the groups', async () => {
    const { api, group, study } = await setup()
    await api.groups.give(group.id, study.id, 1)
    await expect(api.gameManifests.remove(study.id, 1)).rejects.toMatchObject({
      status: 409,
      code: 'MANIFEST_IN_GROUPS',
      details: { groups: [{ id: group.id, code: 'arm-a', name: 'Arm A' }] },
    })
    await api.groups.take(group.id, study.id, 2)
    await expect(api.gameManifests.remove(study.id, 1)).resolves.toBeUndefined()
  })

  it('lets a contributor read and refuses their changes', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const [first] = await api.groups.list()
    await expect(api.groups.get(first?.id ?? '')).resolves.toEqual(first)
    await expect(api.groups.create({ code: 'arm-b', name: 'B' })).rejects.toMatchObject({ status: 403 })
    await expect(api.groups.update(first?.id ?? '', { name: 'B' }, 1)).rejects.toMatchObject({ status: 403 })
  })
})
