import { ApiError, NetworkError } from '@/shared/api'

import { OUTAGE_TEXT, outageOf } from './outage'

describe('outageOf: why the session check failed, in plain words (spec 005, US4)', () => {
  it.each([
    ['no answer at all', new NetworkError(), 'no-answer'],
    ['a 502 from the gateway', new ApiError('HTTP 502 (request r1)', 502, { requestId: 'r1' }), 'not-responding'],
    ['a 503', new ApiError('Service Unavailable', 503), 'not-responding'],
    ['a 504', new ApiError('HTTP 504', 504), 'not-responding'],
    ['a 500', new ApiError('Internal error (request r5)', 500), 'server-error'],
    ['a 429', new ApiError('Too many requests. Try again in 30 s.', 429), 'rate-limited'],
    ['a 403', new ApiError('Forbidden', 403), 'refused'],
    ['another 4xx', new ApiError('Bad request', 400), 'server-error'],
    ['a malformed answer', new ApiError('The CMS server sent an unexpected answer to the session check.'), 'unexpected'],
    ['something else thrown', new TypeError('boom'), 'unexpected'],
  ] as const)('reads %s as %s', (_, error, reason) => {
    expect(outageOf(error).reason).toBe(reason)
  })

  it('keeps the technical detail (status, request id) for the small print', () => {
    expect(outageOf(new ApiError('HTTP 502 (request r1)', 502)).detail).toBe('HTTP 502 (request r1)')
  })

  it('has a plain sentence for every reason, with no status codes in it', () => {
    for (const text of Object.values(OUTAGE_TEXT)) expect(text).not.toMatch(/HTTP|\d{3}/)
    expect(OUTAGE_TEXT['not-responding']).toBe("The CMS server isn't responding right now. It may be restarting or busy; try again in a moment.")
    expect(OUTAGE_TEXT['rate-limited']).toBe('The CMS server is handling too many requests right now. Try again shortly.')
    expect(OUTAGE_TEXT.refused).toBe('The CMS server refused the session check. If this keeps happening, contact the CMS administrator.')
    // The screen's heading already says "Can't reach the CMS server" (QA: the no-answer screen said it twice).
    expect(OUTAGE_TEXT['no-answer']).toBe("The CMS server didn't answer. Check your connection.")
  })

  // The alert is announced on its own, without the heading (QA, T016): it names the server and says what happened.
  it.each(Object.entries(OUTAGE_TEXT))('the %s alert stands on its own: "%s"', (_, text) => {
    expect(text).toMatch(/^The CMS server (didn't answer|isn't responding|is handling too many requests|refused|ran into a problem|sent an answer)/)
  })
})
