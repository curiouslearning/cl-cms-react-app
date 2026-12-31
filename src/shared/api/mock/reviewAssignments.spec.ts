import type { ReviewAssignmentInput } from '../types'
import { createMockApi } from './createMockApi'
import { SEED_NOW, seedIds } from './seed'

const ADMIN = '00000000-0000-4000-8000-000000000001'
const EDITOR = '00000000-0000-4000-8000-000000000003'
const now = () => new Date(SEED_NOW)
const LETTERS: ReviewAssignmentInput = { language: 'en', selection: { type: 'grapheme', from: 1, to: 2 }, checklist: 'text-audio', reviewerId: EDITOR, dueOn: '2026-09-30' }
const audio = () => new File([new Uint8Array([1, 2, 3])], 'a.mp3', { type: 'audio/mpeg' })

/** The mock signed in as an editor, on the seed's day; the letter "a" has a recording. */
async function setup() {
  const mock = createMockApi({ signedInAs: 'user', now })
  await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), audio())
  return mock
}

describe('mock review assignments (Git Issue 62, API DEVSPEC 44)', () => {
  it('lists what is late first, then what is due first, then what is done, and filters', async () => {
    const { api } = await setup()
    const { assignment } = await api.reviewAssignments.create({ ...LETTERS, title: 'Today' })
    const titles = async (query: { reviewer?: string; state?: 'open' | 'done'; language?: string }) =>
      (await api.reviewAssignments.list({ ...query, limit: 50, offset: 0 })).items.map((a) => [a.title, a.state])
    expect(await titles({})).toEqual([
      ['English letters 1–3', 'overdue'],
      ['Today', 'open'],
      ['English words 1–1', 'done'],
    ])
    expect(await titles({ reviewer: 'me', state: 'open' })).toEqual([['Today', 'open']])
    expect(await titles({ reviewer: ADMIN })).toEqual([['English words 1–1', 'done']])
    expect(await titles({ language: 'sw' })).toEqual([])
    await expect(api.reviewAssignments.get(seedIds.reviewAssignment)).resolves.toMatchObject({ state: 'overdue', items: [{ text: 'a' }, { text: 'b' }, { text: 'c' }] })
    await expect(api.reviewAssignments.get(assignment.id)).resolves.toMatchObject({ progress: { items: 2, done: 0, problems: 0 }, createdBy: 'editor@curiouslearning.org' })
  })

  it('makes a title and the checks the checklist asks, and says how many items it leaves out', async () => {
    const { api } = await setup()
    const both = await api.reviewAssignments.create(LETTERS)
    expect(both).toMatchObject({ leftOut: 0, assignment: { title: 'English letters 1–2', reviewer: { id: EDITOR, canReview: true } } })
    const { items } = await api.reviewAssignments.get(both.assignment.id)
    expect(items.map((i) => [i.text, i.checks.map((c) => [c.subject, c.soundId])])).toEqual([
      [
        'a',
        [
          ['text', null],
          ['recording', seedIds.sound('a')],
        ],
      ],
      ['b', [['text', null]]],
    ])
    await expect(api.reviewAssignments.create({ ...LETTERS, checklist: 'audio' })).resolves.toMatchObject({ leftOut: 1, assignment: { progress: { items: 1 } } })
    const flagged = await api.reviewAssignments.create({ ...LETTERS, selection: { type: 'grapheme', review: 'problemFound', from: 1, to: 500 } })
    expect(flagged.assignment.title).toBe('English letters 1–1 (problem found)')
  })

  it('names the field of what cannot be assigned', async () => {
    const { api } = await setup()
    const refused = async (input: Partial<ReviewAssignmentInput>) => {
      const error: unknown = await api.reviewAssignments.create({ ...LETTERS, ...input }).catch((e: unknown) => e)
      return error
    }
    const field = (...path: string[]) => ({ status: 400, details: [{ path }] })
    expect(await refused({ dueOn: '2026-09-29' })).toMatchObject(field('dueOn'))
    expect(await refused({ reviewerId: '00000000-0000-4000-8000-000000000002' })).toMatchObject(field('reviewerId'))
    expect(await refused({ selection: { type: 'grapheme', from: 2, to: 1 } })).toMatchObject(field('selection', 'to'))
    expect(await refused({ selection: { type: 'grapheme', from: 1, to: 501 } })).toMatchObject(field('selection', 'to'))
    expect(await refused({ selection: { type: 'grapheme', from: 400, to: 401 } })).toMatchObject(field('selection'))
    expect(await refused({ language: 'xx' })).toMatchObject({ status: 404 })
  })

  it('sets the review state an answer means, of the item or of its recording', async () => {
    const { api } = await setup()
    const { assignment } = await api.reviewAssignments.create(LETTERS)
    const item = await api.reviewAssignments.item(assignment.id, seedIds.grapheme('a'))
    const [text, recording] = item.checks
    const contentMarker = item.contentMarker ?? ''
    await expect(api.reviewAssignments.answer(assignment.id, text?.id ?? '', { verdict: 'problem', contentMarker })).rejects.toMatchObject({ status: 400 })
    await api.reviewAssignments.answer(assignment.id, text?.id ?? '', { verdict: 'problem', comment: ' Not a letter ', contentMarker })
    const [served] = item.recordings
    expect(served).toMatchObject({ soundId: seedIds.sound('a') })
    await expect(api.reviewAssignments.item(assignment.id, seedIds.grapheme('a'))).resolves.toMatchObject({ checks: [{ answeredBy: 'editor@curiouslearning.org' }, { answeredBy: null }] })
    const answered = await api.reviewAssignments.answer(assignment.id, recording?.id ?? '', { verdict: 'ok', contentMarker, audioVersionId: served?.audioVersionId ?? '' })
    expect(answered.progress).toEqual({ items: 2, done: 1, problems: 1 })
    await expect(api.library.asset(seedIds.grapheme('a'))).resolves.toMatchObject({ review: { state: 'problemFound' } })
    await expect(api.library.audioVersions(seedIds.grapheme('a'))).resolves.toMatchObject([{ review: { state: 'nativeReviewed' } }])
    // A check that set a state is not skipped.
    await expect(api.reviewAssignments.answer(assignment.id, text?.id ?? '', { verdict: 'skipped', comment: 'x' })).rejects.toMatchObject({ status: 409, code: 'CONFLICT' })
  })

  it('refuses an answer about content that is not there any more, and lets a deleted item be skipped', async () => {
    const { api } = await setup()
    const { assignment } = await api.reviewAssignments.create(LETTERS)
    const id = seedIds.grapheme('a')
    const { checks, contentMarker, recordings } = await api.reviewAssignments.item(assignment.id, id)
    await api.graphemes.uploadSoundAudio(id, seedIds.sound('a'), audio())
    const heard = { verdict: 'ok', contentMarker: contentMarker ?? '', audioVersionId: recordings[0]?.audioVersionId ?? '' } as const
    await expect(api.reviewAssignments.answer(assignment.id, checks[1]?.id ?? '', heard)).rejects.toMatchObject({ code: 'REVIEW_CONTENT_CHANGED' })
    await expect(api.reviewAssignments.answer(assignment.id, checks[0]?.id ?? '', { verdict: 'ok', contentMarker: 'old' })).rejects.toMatchObject({ code: 'REVIEW_CONTENT_CHANGED' })
    await expect(api.reviewAssignments.answer(assignment.id, checks[0]?.id ?? '', { verdict: 'skipped', comment: 'Unknown word' })).resolves.toMatchObject({ progress: { done: 0 } })
  })

  it('assigns what changed since its review, and says so of the item and its recording until each is answered', async () => {
    const { api } = await setup()
    const id = seedIds.grapheme('a')
    const [version] = await api.library.audioVersions(id)
    await api.library.addReview(id, { state: 'nativeReviewed' })
    await api.library.addRecordingReview(version?.id ?? '', { state: 'nativeReviewed' })
    const changed = { ...LETTERS, selection: { type: 'grapheme', review: 'changed', from: 1, to: 500 } } as const
    // The seed's "d".
    await expect(api.reviewAssignments.create(changed)).resolves.toMatchObject({ assignment: { progress: { items: 1 } } })
    await api.graphemes.update(id, { text: 'ạ' })
    const { assignment } = await api.reviewAssignments.create(changed)
    expect(assignment).toMatchObject({ title: 'English letters 1–2 (changed since review)', progress: { items: 2 } })
    const marks = async () => {
      const { changedSince, recordings } = await api.reviewAssignments.item(assignment.id, id)
      return [changedSince, ...recordings.map((r) => r.changedSince)]
    }
    expect(await marks()).toEqual([true, true])
    const { checks, contentMarker, recordings } = await api.reviewAssignments.item(assignment.id, id)
    await api.reviewAssignments.answer(assignment.id, checks[0]?.id ?? '', { verdict: 'ok', contentMarker: contentMarker ?? '' })
    expect(await marks()).toEqual([false, true])
    await api.reviewAssignments.answer(assignment.id, checks[1]?.id ?? '', { verdict: 'ok', contentMarker: contentMarker ?? '', audioVersionId: recordings[0]?.audioVersionId ?? '' })
    expect(await marks()).toEqual([false, false])
  })

  it('stores the same answer once, and again when its state no longer stands', async () => {
    const { api } = await setup()
    const { assignment } = await api.reviewAssignments.create(LETTERS)
    const id = seedIds.grapheme('a')
    const { checks, contentMarker, recordings } = await api.reviewAssignments.item(assignment.id, id)
    const total = async () => (await api.library.reviews(id)).total
    const before = await total()
    const yes = { verdict: 'ok', contentMarker: contentMarker ?? '', audioVersionId: recordings[0]?.audioVersionId ?? '' } as const
    const answer = () => api.reviewAssignments.answer(assignment.id, checks[1]?.id ?? '', yes)
    await answer()
    await answer()
    expect(await total()).toBe(before + 1)
    await api.library.addRecordingReview(yes.audioVersionId, { state: 'problemFound', comment: 'Noisy' })
    await answer()
    expect(await total()).toBe(before + 3)
  })

  it('stores the same answer of the next reviewer as theirs', async () => {
    const { api, controls } = await setup()
    const { assignment } = await api.reviewAssignments.create(LETTERS)
    const id = seedIds.grapheme('a')
    const { checks, contentMarker } = await api.reviewAssignments.item(assignment.id, id)
    const answer = () => api.reviewAssignments.answer(assignment.id, checks[0]?.id ?? '', { verdict: 'ok', contentMarker: contentMarker ?? '' })
    await answer()
    const { total } = await api.library.reviews(id)
    await api.reviewAssignments.update(assignment.id, { reviewerId: ADMIN })
    controls.signInAs('admin')
    await answer()
    await expect(api.library.reviews(id)).resolves.toMatchObject({ total: total + 1 })
    await expect(api.reviewAssignments.item(assignment.id, id)).resolves.toMatchObject({ checks: [{ answeredBy: 'admin@curiouslearning.org' }, {}] })
  })

  it('refuses a skip that names a recording the check does not serve', async () => {
    const { api } = await setup()
    const { assignment } = await api.reviewAssignments.create(LETTERS)
    const { checks, recordings } = await api.reviewAssignments.item(assignment.id, seedIds.grapheme('a'))
    const skip = (audioVersionId: string) => api.reviewAssignments.answer(assignment.id, checks[1]?.id ?? '', { verdict: 'skipped', comment: 'x', audioVersionId })
    await expect(skip(ADMIN)).rejects.toMatchObject({ status: 409, code: 'REVIEW_CONTENT_CHANGED' })
    await expect(skip(recordings[0]?.audioVersionId ?? '')).resolves.toMatchObject({ progress: { done: 0 } })
  })

  it('answers for the reviewer only, and for nobody once it is cancelled', async () => {
    const { api, controls } = await setup()
    const { assignment } = await api.reviewAssignments.create(LETTERS)
    const { checks } = await api.reviewAssignments.item(assignment.id, seedIds.grapheme('b'))
    const skip = () => api.reviewAssignments.answer(assignment.id, checks[0]?.id ?? '', { verdict: 'skipped', comment: 'x' })
    controls.signInAs('admin')
    await expect(skip()).rejects.toMatchObject({ status: 403 })
    await expect(api.reviewAssignments.update(assignment.id, { title: ' Mine ', reviewerId: ADMIN })).resolves.toMatchObject({ title: 'Mine', reviewer: { id: ADMIN } })
    await expect(api.reviewAssignments.update(assignment.id, {})).rejects.toMatchObject({ status: 400, message: 'Nothing to change' })
    await expect(skip()).resolves.toMatchObject({ progress: { done: 1 } })
    await expect(api.reviewAssignments.update(assignment.id, { cancelled: true })).resolves.toMatchObject({ state: 'cancelled' })
    await expect(skip()).rejects.toMatchObject({ status: 409, code: 'CONFLICT' })
    await expect(api.reviewAssignments.update(assignment.id, { title: 'Again' })).rejects.toMatchObject({ status: 409 })
  })

  it('does not cancel one that is done, nor take what comes with it, and changes it all the same', async () => {
    const { api } = await setup()
    const { assignment } = await api.reviewAssignments.create({ ...LETTERS, selection: { type: 'grapheme', from: 2, to: 2 } })
    const { checks } = await api.reviewAssignments.item(assignment.id, seedIds.grapheme('b'))
    await api.reviewAssignments.answer(assignment.id, checks[0]?.id ?? '', { verdict: 'skipped', comment: 'x' })
    const refused = { status: 409, code: 'CONFLICT', message: 'This review assignment is done, so it cannot be cancelled' }
    await expect(api.reviewAssignments.update(assignment.id, { cancelled: true, title: 'Mine' })).rejects.toMatchObject(refused)
    await expect(api.reviewAssignments.get(assignment.id)).resolves.toMatchObject({ state: 'done', title: assignment.title })
    await expect(api.reviewAssignments.update(assignment.id, { title: 'Mine' })).resolves.toMatchObject({ state: 'done', title: 'Mine' })
  })

  it('shows a contributor no names and takes nothing from them', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor', now })
    const { items } = await api.reviewAssignments.list({ limit: 50, offset: 0 })
    expect(items.map((a) => [a.reviewer, a.createdBy])).toEqual([
      [null, null],
      [null, null],
    ])
    await expect(api.reviewAssignments.list({ reviewer: EDITOR, limit: 50, offset: 0 })).rejects.toMatchObject({ status: 403 })
    await expect(api.reviewAssignments.list({ reviewer: 'me', limit: 50, offset: 0 })).resolves.toMatchObject({ total: 0 })
    const { items: letters } = await api.reviewAssignments.get(seedIds.reviewAssignment)
    expect(letters[0]?.checks[0]).toMatchObject({ verdict: 'ok', answeredBy: null })
    await expect(api.reviewAssignments.reviewers()).rejects.toMatchObject({ status: 403 })
    await expect(api.reviewAssignments.create(LETTERS)).rejects.toMatchObject({ status: 403 })
    await expect(api.reviewAssignments.get('nope')).rejects.toMatchObject({ status: 400 })
  })

  it('says that staff may use it while the server has reviewers on, and answers 404 to every call once it is off', async () => {
    const { api, controls } = await setup()
    expect(controls.db.session.user).toHaveProperty('canUseReviewAssignments', true)
    controls.signInAs('contributor')
    expect(controls.db.session.user).toHaveProperty('canUseReviewAssignments', true)
    controls.signInAs('asset-reviewer')
    expect(controls.db.session.user).not.toHaveProperty('canUseReviewAssignments')
    controls.db.reviewersEnabled = false
    for (const role of ['admin', 'contributor'] as const) {
      controls.signInAs(role)
      expect(controls.db.session.user).not.toHaveProperty('canUseReviewAssignments')
      const id = seedIds.reviewAssignment
      const calls = [
        () => api.reviewAssignments.list({ limit: 50, offset: 0 }),
        () => api.reviewAssignments.reviewers(),
        () => api.reviewAssignments.create(LETTERS),
        () => api.reviewAssignments.get(id),
        () => api.reviewAssignments.update(id, { title: 'New' }),
        () => api.reviewAssignments.item(id, seedIds.grapheme('a')),
        () => api.reviewAssignments.answer(id, 'c1', { verdict: 'skipped', comment: 'c' }),
      ]
      for (const call of calls) await expect(call()).rejects.toMatchObject({ status: 404 })
    }
  })
})
