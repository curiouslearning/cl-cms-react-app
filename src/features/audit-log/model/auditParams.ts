import { AUDIT_RECORD_TYPES, type AuditLogQuery, type AuditRecordType } from '@/shared/api'

/** What the Audit log shows, kept in the URL query (Git Issue 171). */
export interface AuditView {
  /** A person's user id. */
  readonly person: string | null
  /** A kind of record, as the API names it. */
  readonly record: AuditRecordType | null
  /** The first and the last day, `YYYY-MM-DD`, in the reader's time zone; both included. */
  readonly from: string | null
  readonly to: string | null
  /** 1-based. */
  readonly page: number
  /** The open entry's id. */
  readonly entry: string | null
}

export const DEFAULT_VIEW: AuditView = { person: null, record: null, from: null, to: null, page: 1, entry: null }

/** Entries a page (the API's default `limit`). */
export const PAGE_SIZE = 50

/** The largest `?page` accepted: a link with more is read as page 1. */
const MAX_PAGE = 1_000_000

/** The longest user id the API's `actor` takes. */
const MAX_PERSON = 200

/** A day that exists, in the years 2000 to 2100: a year still being typed ("0202") is not one, nor one the API can't take as a time. */
export function isDay(value: string): boolean {
  const [year, month, day] = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').map(Number) : []
  if (year === undefined || month === undefined || day === undefined || year < 2000 || year > 2100) return false
  const date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day
}

/** The start of a day in local time, `after` days later. */
function dayStart(day: string, after = 0): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date + after).toISOString()
}

function dayOf(params: URLSearchParams, name: string): string | null {
  const value = params.get(name) ?? ''
  return isDay(value) ? value : null
}

/** Reads the view from the URL; a value the API would refuse falls back to its default. */
export function parseView(params: URLSearchParams): AuditView {
  const page = Number(params.get('page'))
  const person = params.get('person') ?? ''
  return {
    person: person !== '' && person.length <= MAX_PERSON ? person : null,
    record: AUDIT_RECORD_TYPES.find((known) => known === params.get('record')) ?? null,
    from: dayOf(params, 'from'),
    to: dayOf(params, 'to'),
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    entry: params.get('entry') || null,
  }
}

/** The URL query of a view: the values that are not defaults, in a stable order. */
export function writeView(view: AuditView): URLSearchParams {
  const params = new URLSearchParams()
  if (view.person !== null) params.set('person', view.person)
  if (view.record !== null) params.set('record', view.record)
  if (view.from !== null) params.set('from', view.from)
  if (view.to !== null) params.set('to', view.to)
  if (view.page > 1) params.set('page', String(view.page))
  if (view.entry !== null) params.set('entry', view.entry)
  return params
}

/** Whether a filter is set. */
export const isFiltered = ({ person, record, from, to }: AuditView): boolean =>
  person !== null || record !== null || from !== null || to !== null

/** Whether the first day is after the last (`YYYY-MM-DD` sorts as dates do). */
export const daysReversed = ({ from, to }: AuditView): boolean => from !== null && to !== null && from > to

/** The request for a view's page. The API's `to` is exclusive, so it is the start of the day after the last. */
export function queryOf({ person, record, from, to, page }: AuditView): AuditLogQuery {
  return {
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    ...(person === null ? {} : { actor: person }),
    ...(record === null ? {} : { recordType: record }),
    ...(from === null ? {} : { from: dayStart(from) }),
    ...(to === null ? {} : { to: dayStart(to, 1) }),
  }
}

/** The 1-based page of the entries that start at `offset`: what is on screen, while the next page still loads. */
export const pageAt = (offset: number): number => Math.floor(offset / PAGE_SIZE) + 1

/** The number of pages for `total` matches, at least 1. */
export const pageCount = (total: number): number => Math.max(1, Math.ceil(total / PAGE_SIZE))
