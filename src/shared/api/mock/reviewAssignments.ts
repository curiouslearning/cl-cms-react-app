import type { ReviewAssignmentsApi } from '../CmsApi'
import { ApiError } from '../errors'
import {
  REVIEW_ASSIGNMENT_MAX_ITEMS,
  type AssignableReviewer,
  type RecordedType,
  type ReviewAssignment,
  type ReviewAssignmentItem,
  type ReviewAssignmentItemDetail,
  type ReviewAssignmentState,
  type ReviewState,
} from '../types'
import { audioVersionsOf } from './audioVersions'
import { findLanguage, newUuid, type ReviewAssignmentRecord } from './db'
import { soundsOf } from './lexicon'
import { contentOf, entries, fingerprint, intIn, MAX_LIMIT } from './library'
import { addReview, itemReview, recordingReview } from './reviews'
import { badRequest, notFound, type Access, type MockRuntime } from './runtime'

type CheckRecord = ReviewAssignmentRecord['checks'][number]

const DEFAULT_LIMIT = 50
const MAX_COMMENT = 500
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const DAY = /^\d{4}-\d{2}-\d{2}$/

const KIND_NAMES: Readonly<Record<RecordedType, string>> = { grapheme: 'letters', syllable: 'syllables', word: 'words', sentence: 'sentences' }
const STATE_NAMES: Readonly<Record<ReviewState | 'changed', string>> = {
  notReviewed: 'not reviewed',
  aiChecked: 'AI checked',
  nativeReviewed: 'native reviewed',
  problemFound: 'problem found',
  changed: 'changed since review',
}
const STATE_ORDER: readonly ReviewAssignmentState[] = ['overdue', 'open', 'done', 'cancelled']

const invalid = (field: string, message: string) => new ApiError(message, 400, { code: 'VALIDATION_ERROR', details: [{ path: field.split('.'), message }] })
const conflict = (message: string) => new ApiError(message, 409, { code: 'CONFLICT' })
const contentChanged = (message: string) => new ApiError(message, 409, { code: 'REVIEW_CONTENT_CHANGED' })
const cancelled = () => conflict('This review assignment was cancelled: it takes no more answers or changes')

/** Git Issue 62: the API's review assignment routes (its DEVSPEC 44) in memory. */
export function mockReviewAssignments(rt: MockRuntime): ReviewAssignmentsApi {
  const today = () => rt.nowIso().slice(0, 10)
  const assignable = (): AssignableReviewer[] =>
    rt.db.users
      .filter((u) => u.role === 'admin' || u.role === 'user')
      .map(({ id, email }) => ({ id, email }))
      .sort((a, b) => a.email.localeCompare(b.email))
  const myId = () => rt.db.users.find((u) => u.email === rt.actor())?.id

  const find = (id: string): ReviewAssignmentRecord => {
    if (!UUID.test(id)) throw badRequest('id: Invalid UUID')
    const record = rt.db.reviewAssignments.find((a) => a.id === id)
    if (!record) throw notFound(`Review assignment "${id}" not found`)
    return record
  }
  const checkReviewer = (id: string) => {
    if (!assignable().some((person) => person.id === id)) throw invalid('reviewerId', 'Only an admin or editor of the CMS can be assigned')
  }
  const checkDue = (dueOn: string) => {
    if (!DAY.test(dueOn)) throw invalid('dueOn', 'Invalid ISO date')
    if (dueOn < today()) throw invalid('dueOn', 'The due date has passed')
  }
  const checkTitle = (title: string | undefined) => {
    if (title !== undefined && title.trim().length > 200) throw invalid('title', 'Too big: expected string to have <=200 characters')
  }

  /** The checks by item, in their order. */
  const byItem = ({ checks }: ReviewAssignmentRecord): CheckRecord[][] =>
    [...new Set(checks.map((c) => c.assetId))].map((assetId) => checks.filter((c) => c.assetId === assetId))
  const view = (record: ReviewAssignmentRecord): ReviewAssignment => {
    const items = byItem(record)
    const done = items.filter((checks) => checks.every((c) => c.verdict !== null)).length
    const names = rt.user?.role !== 'contributor'
    const person = [...rt.db.users, ...rt.db.removedUsers].find((u) => u.id === record.reviewerId)
    return {
      id: record.id,
      language: record.language,
      title: record.title,
      checklist: record.checklist,
      reviewer: names && person ? { id: person.id, email: person.email, canReview: assignable().some((p) => p.id === person.id) } : null,
      dueOn: record.dueOn,
      state: record.cancelled ? 'cancelled' : done === items.length ? 'done' : record.dueOn < today() ? 'overdue' : 'open',
      progress: { items: items.length, done, problems: items.filter((checks) => checks.some((c) => c.verdict === 'problem')).length },
      createdAt: record.createdAt,
      createdBy: names ? record.createdBy : null,
    }
  }
  const live = (record: ReviewAssignmentRecord, assetId: string) => entries(rt.db, record.language).find(({ summary }) => summary.id === assetId)?.summary
  const itemView = (record: ReviewAssignmentRecord, checks: readonly CheckRecord[]): ReviewAssignmentItem[] => {
    const [first] = checks
    if (!first) return []
    const now = live(record, first.assetId)
    return [
      {
        assetId: first.assetId,
        type: first.type,
        text: now?.text ?? first.text,
        deleted: !now,
        checks: checks.map(({ assetId: _asset, type: _type, text: _text, ...check }) => ({ ...check, answeredBy: rt.user?.role === 'contributor' ? null : check.answeredBy })),
      },
    ]
  }
  const detail = (record: ReviewAssignmentRecord, assetId: string): ReviewAssignmentItemDetail => {
    const [item] = itemView(
      record,
      record.checks.filter((c) => c.assetId === assetId),
    )
    if (!item) throw notFound(`"${assetId}" is not in this review assignment`)
    const now = live(record, assetId)
    if (!now) return { ...item, gloss: null, imageUrl: null, contentMarker: null, changedSince: false, recordings: [] }
    const content = contentOf(rt.db, assetId)
    const label = (soundId: string | null) => {
      const sound = soundsOf(rt.db, assetId).find((s) => s.id === soundId)
      return rt.db.phonemes.find((p) => p.id === sound?.phonemeId)?.label ?? null
    }
    return {
      ...item,
      gloss: now.gloss,
      imageUrl: rt.db.graphemes.find((g) => g.id === assetId)?.image?.dataUrl ?? null,
      contentMarker: fingerprint(content),
      changedSince: now.review.changedSince,
      recordings: audioVersionsOf(rt, assetId, content)
        .filter((v) => v.current)
        .map(({ id, soundId, fileUrl, review }) => ({ soundId, label: label(soundId), audioVersionId: id, changedSince: review.changedSince, fileUrl })),
    }
  }

  /** While the setting is off none of the API's routes is there, whoever asks (Git Issue 62). */
  function call<T>(access: Access, handler: () => T): Promise<T> {
    if (rt.db.reviewersEnabled) return rt.call(access, handler)
    return rt.call('signed-in', () => {
      throw notFound('There are no review assignments on this server')
    })
  }

  return {
    list: (query) =>
      call('signed-in', () => {
        const limit = intIn(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT, 'limit')
        const offset = intIn(query.offset, 0, 0, Number.MAX_SAFE_INTEGER, 'offset')
        if (rt.user?.role === 'contributor' && query.reviewer !== undefined && query.reviewer !== 'me') {
          throw new ApiError('Only an editor can list the assignments of someone else. Use reviewer=me', 403)
        }
        const reviewer = query.reviewer === 'me' ? (myId() ?? '') : query.reviewer
        const all = rt.db.reviewAssignments
          .filter((a) => (query.language === undefined || a.language === query.language) && (reviewer === undefined || a.reviewerId === reviewer))
          .map((record, seq) => ({ seq, shown: view(record) }))
          .filter(({ shown }) => query.state === undefined || shown.state === query.state)
          .sort((a, b) => {
            const byState = STATE_ORDER.indexOf(a.shown.state) - STATE_ORDER.indexOf(b.shown.state)
            if (byState !== 0) return byState
            const runs = a.shown.state === 'overdue' || a.shown.state === 'open'
            return runs ? a.shown.dueOn.localeCompare(b.shown.dueOn) || a.seq - b.seq : b.seq - a.seq
          })
        return { items: all.slice(offset, offset + limit).map(({ shown }) => shown), total: all.length, limit, offset }
      }),

    reviewers: () => call('editor', assignable),

    create: ({ language, selection: { type, review, from, to }, checklist, reviewerId, dueOn, title }) =>
      call('editor', () => {
        if (!Number.isInteger(from) || from < 1) throw invalid('selection.from', 'Too small: expected number to be >=1')
        if (!Number.isInteger(to) || to < from) throw invalid('selection.to', 'The range ends before it starts')
        if (to - from >= REVIEW_ASSIGNMENT_MAX_ITEMS) throw invalid('selection.to', `An assignment holds at most ${String(REVIEW_ASSIGNMENT_MAX_ITEMS)} items`)
        checkTitle(title)
        const known = findLanguage(rt.db, language)
        if (!known) throw notFound(`Unknown language "${language}"`)
        checkDue(dueOn)
        checkReviewer(reviewerId)
        const selected = entries(rt.db, language, type)
          .map((e) => e.summary)
          .filter((a) => review === undefined || (review === 'changed' ? a.review.changedSince : a.review.state === review))
          .sort((a, b) => a.text.localeCompare(b.text) || a.id.localeCompare(b.id))
          .slice(from - 1, to)
        const checks = selected.flatMap(({ id: assetId, text, audioState }): CheckRecord[] => {
          const recorded =
            type === 'grapheme'
              ? soundsOf(rt.db, assetId)
                  .filter((s) => s.audio !== null)
                  .map((s) => s.id)
              : audioState === 'linked'
                ? [null]
                : []
          const asked: Pick<CheckRecord, 'subject' | 'soundId'>[] = [
            ...(checklist === 'audio' ? [] : [{ subject: 'text' as const, soundId: null }]),
            ...(checklist === 'text' ? [] : recorded.map((soundId) => ({ subject: 'recording' as const, soundId }))),
          ]
          return asked.map((check) => ({ ...check, id: newUuid(rt.db), assetId, type, text, verdict: null, comment: null, answeredAt: null, answeredBy: null }))
        })
        if (checks.length === 0) throw invalid('selection', selected.length === 0 ? 'Nothing in the library matches this selection' : 'Nothing in this selection has a recording to review')
        const made = `${known.displayName} ${KIND_NAMES[type]} ${String(from)}–${String(from + selected.length - 1)}${review === undefined ? '' : ` (${STATE_NAMES[review]})`}`
        const record: ReviewAssignmentRecord = {
          id: newUuid(rt.db),
          language,
          title: title?.trim() || made,
          checklist,
          reviewerId,
          dueOn,
          cancelled: false,
          createdAt: rt.nowIso(),
          createdBy: rt.actor() ?? 'unknown',
          checks,
        }
        rt.db.reviewAssignments.push(record)
        return { assignment: view(record), leftOut: selected.length - byItem(record).length }
      }),

    get: (id) =>
      call('signed-in', () => {
        const record = find(id)
        return { ...view(record), items: byItem(record).flatMap((checks) => itemView(record, checks)) }
      }),

    update: (id, change) =>
      call('editor', () => {
        const { title, dueOn, reviewerId, cancelled: cancel } = change
        if (Object.values(change).every((value) => value === undefined)) throw badRequest('Nothing to change')
        const record = find(id)
        checkTitle(title)
        if (title !== undefined && title.trim() === '') throw invalid('title', 'Too small: expected string to have >=1 characters')
        if (record.cancelled) throw cancelled()
        if (dueOn !== undefined && dueOn !== record.dueOn) checkDue(dueOn)
        if (reviewerId !== undefined && reviewerId !== record.reviewerId) checkReviewer(reviewerId)
        if (cancel && view(record).state === 'done') throw conflict('This review assignment is done, so it cannot be cancelled')
        if (title !== undefined) record.title = title.trim()
        if (dueOn !== undefined) record.dueOn = dueOn
        if (reviewerId !== undefined) record.reviewerId = reviewerId
        if (cancel) record.cancelled = true
        return view(record)
      }),

    item: (id, assetId) => call('signed-in', () => detail(find(id), assetId)),

    answer: (id, checkId, { verdict, comment: typed, contentMarker, audioVersionId }) =>
      call('editor', () => {
        const record = find(id)
        if (record.reviewerId !== myId()) throw new ApiError('Only the person this review is assigned to can answer it', 403)
        if (record.cancelled) throw cancelled()
        const check = record.checks.find((c) => c.id === checkId)
        if (!check) throw notFound(`Check "${checkId}" is not in this review assignment`)
        const comment = typed?.trim() || null
        if (comment !== null && comment.length > MAX_COMMENT) throw invalid('comment', `Too big: expected string to have <=${String(MAX_COMMENT)} characters`)
        if (verdict === 'skipped' && check.verdict !== null && check.verdict !== 'skipped') {
          throw conflict('This check was already answered, and the review state it set stays. Answer Yes or Problem instead of skipping it')
        }
        if (verdict !== 'ok' && comment === null) throw invalid('comment', verdict === 'problem' ? 'Say what the problem is' : 'Say why it cannot be checked')
        const otherRecording = () => contentChanged('The recording was replaced or removed since it was heard. Load the item again')
        const serves = (item: ReviewAssignmentItemDetail) => item.recordings.some((r) => r.soundId === check.soundId && r.audioVersionId === audioVersionId)
        const same = check.verdict === verdict && check.comment === comment && check.answeredBy === rt.actor()
        if (verdict === 'skipped') {
          if (check.subject === 'recording' && audioVersionId !== undefined && !serves(detail(record, check.assetId))) throw otherRecording()
          if (same) return view(record)
        } else {
          if (contentMarker === undefined) throw invalid('contentMarker', 'Say which content the answer is about')
          if (check.subject === 'recording' && audioVersionId === undefined) throw invalid('audioVersionId', 'Say which recording the answer is about')
          const now = detail(record, check.assetId)
          if (now.deleted) throw contentChanged('This item was deleted from the library. It can only be skipped')
          if (check.subject === 'recording' && !serves(now)) throw otherRecording()
          if (now.contentMarker !== contentMarker) throw contentChanged('The content of this asset changed since it was read. Read it again before reviewing it')
          const version = check.subject === 'recording' ? (audioVersionId ?? null) : null
          const content = contentOf(rt.db, check.assetId)
          const state = verdict === 'ok' ? 'nativeReviewed' : 'problemFound'
          // Sent twice by one person: the answer and the state it set are there already.
          const set = version === null ? itemReview(rt.db, check.assetId, content) : recordingReview(rt.db, version, content)
          if (same && set.state === state && !set.changedSince) return view(record)
          addReview(rt, { assetId: check.assetId, audioVersionId: version, content }, { state, ...(comment === null ? {} : { comment }) })
        }
        Object.assign(check, { verdict, comment, answeredAt: rt.nowIso(), answeredBy: rt.actor() })
        return view(record)
      }),
  }
}
