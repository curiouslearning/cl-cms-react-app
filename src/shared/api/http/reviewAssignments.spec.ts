import { createdReviewAssignmentJson, errorJson, reviewAssignmentItemJson, reviewAssignmentWithItemsJson } from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { invalidFieldOf } from '../errors'
import { httpReviewAssignments } from './reviewAssignments'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0], baseUrl = '') => {
  const fake = fakeFetch(routes)
  return { fake, reviews: httpReviewAssignments(createTransport({ baseUrl, fetch: fake.fetch }), baseUrl) }
}

const LIST = '/api/review-assignments'
const { kind: _kind, ...assignment } = createdReviewAssignmentJson.assignment
const ONE = `${LIST}/${assignment.id}`
const { assetId } = reviewAssignmentItemJson

describe('HTTP review assignments (Git Issue 62)', () => {
  it('lists a page with the filters that are set, a contributor’s without names', async () => {
    const nameless = { ...assignment, reviewer: null, createdBy: null }
    const { fake, reviews } = setup({ [`GET ${LIST}`]: { json: { items: [assignment, nameless], total: 7, limit: 2, offset: 4 } } })
    await expect(reviews.list({ reviewer: 'me', state: 'overdue', language: 'sw', limit: 2, offset: 4 })).resolves.toEqual({ items: [assignment, nameless], total: 7, limit: 2, offset: 4 })
    expect(fake.only().query).toEqual({ reviewer: 'me', state: 'overdue', language: 'sw', limit: '2', offset: '4' })
  })

  it('reads one with its items, and the people who can be assigned', async () => {
    const { kind: _k, ...withItems } = reviewAssignmentWithItemsJson
    const people = [{ id: 'u1', email: 'editor@curiouslearning.org' }]
    const { reviews } = setup({ [`GET ${ONE}`]: { json: reviewAssignmentWithItemsJson }, [`GET ${LIST}/reviewers`]: { json: people } })
    await expect(reviews.get(assignment.id)).resolves.toEqual(withItems)
    await expect(reviews.reviewers()).resolves.toEqual(people)
  })

  it('refuses a state, a checklist or a verdict the contract does not name', async () => {
    const [item] = reviewAssignmentWithItemsJson.items
    const [check] = reviewAssignmentItemJson.checks
    for (const json of [
      { ...reviewAssignmentWithItemsJson, state: 'late' },
      { ...reviewAssignmentWithItemsJson, checklist: 'games' },
      { ...reviewAssignmentWithItemsJson, items: [{ ...item, checks: [{ ...check, verdict: 'maybe' }] }] },
    ]) {
      const { reviews } = setup({ [`GET ${ONE}`]: { json } })
      await expect(reviews.get(assignment.id)).rejects.toThrow()
    }
  })

  it('reads an item with its files on the API, and gives no address for one that is somewhere else', async () => {
    const path = `GET ${ONE}/items/${assetId}`
    const { reviews } = setup({ [path]: { json: reviewAssignmentItemJson } }, 'https://api.test')
    await expect(reviews.item(assignment.id, assetId)).resolves.toMatchObject({
      contentMarker: 'm1',
      imageUrl: `https://api.test/api/graphemes/${assetId}/image?v=m1`,
      recordings: [{ soundId: 's1', label: '/a/', fileUrl: expect.stringMatching(/^https:\/\/api\.test\/api\/library\/audio-versions\//) as string }],
    })
    const [recording] = reviewAssignmentItemJson.recordings
    const elsewhere = setup({ [path]: { json: { ...reviewAssignmentItemJson, imageUrl: null, recordings: [{ ...recording, fileUrl: 'https://evil.test/a.mp3' }] } } }, 'https://api.test')
    await expect(elsewhere.reviews.item(assignment.id, assetId)).resolves.toMatchObject({ imageUrl: null, recordings: [{ soundId: 's1', audioVersionId: recording?.audioVersionId, fileUrl: null }] })
  })

  it('reads who answered, and nobody from an API that does not say', async () => {
    const path = `GET ${ONE}/items/${assetId}`
    const { reviews } = setup({ [path]: { json: reviewAssignmentItemJson } }, 'https://api.test')
    await expect(reviews.item(assignment.id, assetId)).resolves.toMatchObject({ checks: [{ answeredBy: 'editor@curiouslearning.org' }, { answeredBy: null }] })
    const before = { ...reviewAssignmentItemJson, checks: reviewAssignmentItemJson.checks.map(({ answeredBy: _by, ...check }) => check) }
    await expect(setup({ [path]: { json: before } }, 'https://api.test').reviews.item(assignment.id, assetId)).resolves.toMatchObject({ checks: [{ answeredBy: null }, { answeredBy: null }] })
  })

  it('reads what changed since its review, and nothing from an API that does not say', async () => {
    const path = `GET ${ONE}/items/${assetId}`
    await expect(setup({ [path]: { json: reviewAssignmentItemJson } }).reviews.item(assignment.id, assetId)).resolves.toMatchObject({ changedSince: true, recordings: [{ changedSince: true }] })
    const { changedSince: _changed, ...older } = reviewAssignmentItemJson
    const before = { ...older, recordings: older.recordings.map(({ changedSince: _since, ...recording }) => recording) }
    await expect(setup({ [path]: { json: before } }).reviews.item(assignment.id, assetId)).resolves.toMatchObject({ changedSince: false, recordings: [{ changedSince: false }] })
  })

  it('assigns, changes and answers with what was given, and nothing else', async () => {
    const input = { language: 'sw', selection: { type: 'grapheme', from: 1, to: 2 }, checklist: 'text-audio', reviewerId: 'u1', dueOn: '2027-01-15' } as const
    const made = setup({ [`POST ${LIST}`]: { status: 201, json: createdReviewAssignmentJson } })
    await expect(made.reviews.create(input)).resolves.toEqual({ assignment, leftOut: 1 })
    expect(made.fake.only().body).toEqual(input)
    const changed = setup({ [`PATCH ${ONE}`]: { json: assignment } })
    await changed.reviews.update(assignment.id, { dueOn: '2027-02-01' })
    expect(changed.fake.only().body).toEqual({ dueOn: '2027-02-01' })
    const answered = setup({ [`PUT ${ONE}/checks/c1/answer`]: { json: assignment } })
    await answered.reviews.answer(assignment.id, 'c1', { verdict: 'problem', comment: 'Wrong', contentMarker: 'm1' })
    expect(answered.fake.only().body).toEqual({ verdict: 'problem', comment: 'Wrong', contentMarker: 'm1' })
  })

  it("keeps a refusal's code, and the field a 400 is about", async () => {
    const changed = setup({ [`PUT ${ONE}/checks/c1/answer`]: { status: 409, json: errorJson('REVIEW_CONTENT_CHANGED', 'Changed') } })
    await expect(changed.reviews.answer(assignment.id, 'c1', { verdict: 'ok' })).rejects.toMatchObject({ status: 409, code: 'REVIEW_CONTENT_CHANGED' })
    const details = [{ path: ['selection', 'to'], message: 'The range ends before it starts' }]
    const refused = setup({ [`PATCH ${ONE}`]: { status: 400, json: { error: { code: 'VALIDATION_ERROR', message: 'Invalid', details } } } })
    const error: unknown = await refused.reviews.update(assignment.id, { title: '' }).catch((e: unknown) => e)
    expect(invalidFieldOf(error)).toEqual({ field: 'selection.to', message: 'The range ends before it starts' })
    expect(invalidFieldOf(new Error('Boom'))).toBeNull()
  })
})
