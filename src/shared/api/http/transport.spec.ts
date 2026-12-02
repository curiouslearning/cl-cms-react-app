import { fakeFetch } from '@/test/fakeFetch'

import { ApiError, NetworkError, SessionExpiredError } from '../errors'
import { number, object, string } from './decode'
import { createTransport } from './transport'

const thing = object({ id: string, size: number })

describe('HTTP transport (FR-002 to FR-006)', () => {
  it('sends JSON with credentials and decodes the answer', async () => {
    const fake = fakeFetch({ 'POST /api/things': { status: 201, json: { id: 't1', size: 3, extra: true } } })
    const transport = createTransport({ baseUrl: 'https://api.example.org', fetch: fake.fetch })
    await expect(transport.request('POST', '/api/things', thing, { body: { name: 'x' } })).resolves.toEqual({
      id: 't1',
      size: 3,
    })
    const call = fake.only()
    expect(call).toMatchObject({ method: 'POST', url: 'https://api.example.org/api/things', body: { name: 'x' } })
    expect(call.credentials).toBe('include')
    expect(call.headers).toMatchObject({ accept: 'application/json', 'content-type': 'application/json' })
  })

  it('adds the query string and sends no body or content type without one', async () => {
    const fake = fakeFetch({ 'GET /api/things': { json: { id: 't1', size: 3 } } })
    await createTransport({ baseUrl: '', fetch: fake.fetch }).request('GET', '/api/things', thing, {
      query: { scope: 'all', dryRun: 'true' },
    })
    const call = fake.only()
    expect(call.url).toBe('/api/things?scope=all&dryRun=true')
    expect(call.body).toBeUndefined()
    expect(call.headers['content-type']).toBeUndefined()
  })

  it('accepts an answer without a body when none is needed (204, 202)', async () => {
    const fake = fakeFetch({ 'DELETE /api/things/t1': { status: 204 }, 'POST /api/jobs': { status: 202, json: {} } })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.send('DELETE', '/api/things/t1')).resolves.toBeUndefined()
    await expect(transport.send('POST', '/api/jobs')).resolves.toBeUndefined()
  })

  it('reads an optional answer: null for 204, the decoded body otherwise (spec 023, research R2)', async () => {
    const fake = fakeFetch({
      'DELETE /api/things/a': { status: 204 },
      'DELETE /api/things/b': { json: { id: 'b', size: 1 } },
    })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.requestOrEmpty('DELETE', '/api/things/a', thing)).resolves.toBeNull()
    await expect(transport.requestOrEmpty('DELETE', '/api/things/b', thing, { query: { force: 'true' } })).resolves.toEqual({ id: 'b', size: 1 })
    expect(fake.calls.map((c) => c.url)).toEqual(['/api/things/a', '/api/things/b?force=true'])
  })

  it('reports an optional answer of the wrong shape as an unexpected answer (spec 023)', async () => {
    const fake = fakeFetch({ 'DELETE /api/things/a': { json: { id: 3 } } })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).requestOrEmpty('DELETE', '/api/things/a', thing)).rejects.toBeInstanceOf(ApiError)
  })

  it('reports a request that got no answer as a NetworkError, keeping the cause', async () => {
    const cause = new TypeError('Failed to fetch')
    const fake = fakeFetch({ 'GET /api/things': { reject: cause } })
    const failure = createTransport({ baseUrl: '', fetch: fake.fetch }).request('GET', '/api/things', thing)
    await expect(failure).rejects.toBeInstanceOf(NetworkError)
    await expect(failure).rejects.toMatchObject({ cause })
  })

  it('reports a 401 as SessionExpiredError', async () => {
    const fake = fakeFetch({
      'GET /api/things': { status: 401, json: { error: { code: 'UNAUTHENTICATED', message: 'Sign in' } } },
    })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.send('GET', '/api/things')).rejects.toBeInstanceOf(SessionExpiredError)
  })

  it('uses the message of the error envelope, and the status, for other failures', async () => {
    const fake = fakeFetch({
      'DELETE /api/languages/en': {
        status: 409,
        json: { error: { code: 'CONFLICT', message: 'Language "en" has 3 language packs', details: null } },
      },
    })
    const failure = createTransport({ baseUrl: '', fetch: fake.fetch }).send('DELETE', '/api/languages/en')
    await expect(failure).rejects.toEqual(new ApiError('Language "en" has 3 language packs', 409))
    await expect(failure).rejects.not.toBeInstanceOf(SessionExpiredError)
  })

  it('adds the first validation detail to a generic 400, naming the field (spec 007, T034)', async () => {
    const fake = fakeFetch({
      'POST /api/graphemes': [
        {
          status: 400,
          json: {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Request validation failed',
              details: [
                { code: 'too_big', path: ['text'], message: 'Too big: expected string to have <=100 characters' },
                { code: 'too_big', path: ['notes'], message: 'Too big: expected string to have <=1000 characters' },
              ],
            },
          },
        },
        { status: 400, json: { error: { code: 'VALIDATION_ERROR', message: 'Request validation failed', details: [{ path: [], message: 'Unrecognized key: "x"' }] } } },
      ],
    })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.send('POST', '/api/graphemes', { body: {} })).rejects.toEqual(
      new ApiError('Request validation failed: text: Too big: expected string to have <=100 characters (and 1 more)', 400),
    )
    await expect(transport.send('POST', '/api/graphemes', { body: {} })).rejects.toEqual(
      new ApiError('Request validation failed: Unrecognized key: "x"', 400),
    )
  })

  it('keeps a 422’s message and lists its problems from error.details (spec 008, research R2)', async () => {
    const fake = fakeFetch({
      'POST /api/things': {
        status: 422,
        json: {
          error: {
            code: 'CONTENT_INVALID',
            message: 'Content does not match the app schema (3 problems)',
            details: [
              { path: '/', message: "must have required property 'title'" },
              { path: ['Levels', 0, 'a/b~c'], message: 'must be object' },
              { path: 7, message: 'ignored: a path that is neither text nor a list' },
              'ignored: not a record',
            ],
          },
        },
      },
    })
    const error: unknown = await createTransport({ baseUrl: '', fetch: fake.fetch })
      .send('POST', '/api/things', { body: {} })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 422,
      message: 'Content does not match the app schema (3 problems)',
      issues: [
        { path: '/', message: "must have required property 'title'" },
        { path: '/Levels/0/a~1b~0c', message: 'must be object' },
      ],
    })
  })

  it('reads a 422’s problems from the contract’s error.errors first (spec 008, research R2)', async () => {
    const fake = fakeFetch({
      'POST /api/things': {
        status: 422,
        json: { error: { code: 'X', message: 'Invalid', errors: [{ path: '', message: 'must be object' }], details: [{ path: '/x', message: 'other' }] } },
      },
    })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('POST', '/api/things')).rejects.toMatchObject({
      message: 'Invalid',
      issues: [{ path: '', message: 'must be object' }],
    })
  })

  it('keeps the envelope’s code and details, so callers can tell refusals apart (spec 013, research R3)', async () => {
    const fake = fakeFetch({
      'POST /api/apps/a/schema/versions': {
        status: 409,
        json: { error: { code: 'SCHEMA_VERSION_NOT_GREATER', message: 'Not greater', details: { latestSchemaVersion: '3.0.0', suggested: '4.0.0' } } },
      },
      'GET /api/plain': { status: 500, json: { error: { message: 'Boom' } } },
    })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.send('POST', '/api/apps/a/schema/versions')).rejects.toMatchObject({
      status: 409,
      code: 'SCHEMA_VERSION_NOT_GREATER',
      details: { latestSchemaVersion: '3.0.0', suggested: '4.0.0' },
      message: 'Not greater',
    })
    await expect(transport.send('GET', '/api/plain')).rejects.toMatchObject({ status: 500, code: null, details: undefined })
  })

  it('keeps each 422 problem’s code, e.g. a reference that is not found (spec 013, contract §7.2)', async () => {
    const fake = fakeFetch({
      'POST /api/things': {
        status: 422,
        json: {
          error: {
            code: 'CONTENT_INVALID',
            message: 'Invalid references',
            details: [
              { path: '/Levels/0/stone', message: 'Grapheme not found', code: 'REFERENCE_NOT_FOUND' },
              { path: '/title', message: 'must be string' },
            ],
          },
        },
      },
    })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('POST', '/api/things')).rejects.toMatchObject({
      code: 'CONTENT_INVALID',
      issues: [
        { path: '/Levels/0/stone', message: 'Grapheme not found', code: 'REFERENCE_NOT_FOUND' },
        { path: '/title', message: 'must be string' },
      ],
    })
  })

  it('lists no problems for other statuses (spec 008)', async () => {
    const fake = fakeFetch({
      'POST /api/things': { status: 400, json: { error: { code: 'V', message: 'Bad', details: [{ path: ['data'], message: 'Expected object' }] } } },
    })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('POST', '/api/things')).rejects.toMatchObject({
      message: 'Bad: data: Expected object',
      issues: [],
    })
  })

  it('keeps a specific 400 message as it is when its detail only repeats it (spec 007, T034)', async () => {
    const message = 'Segment 2 is not a sound of "en"'
    const fake = fakeFetch({
      'POST /api/words': { status: 400, json: { error: { code: 'VALIDATION_ERROR', message, details: [{ path: ['segments', 2], message }] } } },
    })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('POST', '/api/words', { body: {} })).rejects.toEqual(
      new ApiError(message, 400, { code: 'VALIDATION_ERROR', details: [{ path: ['segments', 2], message }] }),
    )
  })

  it.each([
    ['an HTML error page', { status: 502, text: '<html>Bad Gateway</html>' }],
    ['an envelope without a message', { status: 500, json: { error: { code: 'INTERNAL_ERROR' } } }],
    ['an empty body', { status: 503, text: '' }],
  ])('falls back to HTTP <status> for %s', async (_, reply) => {
    const fake = fakeFetch({ 'GET /api/things': reply })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.send('GET', '/api/things')).rejects.toEqual(
      new ApiError(`HTTP ${String(reply.status)}`, reply.status),
    )
  })

  it('reports a success answer that is not JSON as an unexpected answer', async () => {
    const fake = fakeFetch({ 'GET /api/things': { status: 200, text: '<html>index.html from a misrouted proxy</html>' } })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.request('GET', '/api/things', thing)).rejects.toEqual(
      new ApiError('The CMS server sent an unexpected answer (not JSON).', 200),
    )
  })

  it('reports a success answer of the wrong shape as an unexpected answer, naming the field', async () => {
    const fake = fakeFetch({ 'GET /api/things': { json: { id: 't1', size: 'big' } } })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.request('GET', '/api/things', thing)).rejects.toEqual(
      new ApiError('The CMS server sent an unexpected answer ($.size: expected a number).', 200),
    )
  })

  it('reports a body that fails while being read as a NetworkError', async () => {
    const broken = new Response('{"id":')
    jest.spyOn(broken, 'text').mockRejectedValue(new TypeError('network error'))
    const transport = createTransport({ baseUrl: '', fetch: () => Promise.resolve(broken) })
    await expect(transport.request('GET', '/api/things', thing)).rejects.toBeInstanceOf(NetworkError)
  })

  it('sends multipart bodies without a JSON content type, and extra headers', async () => {
    const fake = fakeFetch({ 'POST /api/content-items': { status: 201, json: { id: 'c1', size: 1 } } })
    const form = new FormData()
    form.append('kind', 'lang')
    await createTransport({ baseUrl: '', fetch: fake.fetch }).request('POST', '/api/content-items', thing, {
      form,
      headers: { 'Idempotency-Key': 'k-1' },
    })
    const call = fake.only()
    expect(call.form?.get('kind')).toBe('lang')
    expect(call.headers['content-type']).toBeUndefined()
    expect(call.headers['idempotency-key']).toBe('k-1')
  })

  it('sends PUT with a multipart body (spec 007 file uploads)', async () => {
    const fake = fakeFetch({ 'PUT /api/things/t1/file': { json: { id: 't1', size: 9 } } })
    const form = new FormData()
    form.append('file', new File(['x'], 'x.png', { type: 'image/png' }), 'x.png')
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.request('PUT', '/api/things/t1/file', thing, { form })).resolves.toEqual({ id: 't1', size: 9 })
    const call = fake.only()
    expect(call.method).toBe('PUT')
    expect(call.credentials).toBe('include')
    expect(call.form?.get('file')).toBeInstanceOf(File)
  })

  it('says when to try again after a rate limit, with the request id, and does not retry', async () => {
    const fake = fakeFetch({
      'GET /api/things': {
        status: 429,
        headers: { 'Retry-After': '30', 'X-Request-Id': 'req-429' },
        json: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, slow down.' } },
      },
    })
    const failure = createTransport({ baseUrl: '', fetch: fake.fetch }).send('GET', '/api/things')
    await expect(failure).rejects.toEqual(
      new ApiError('Too many requests, slow down. Try again in 30 s. (request req-429)', 429),
    )
    await expect(failure).rejects.toMatchObject({ requestId: 'req-429' })
    expect(fake.calls).toHaveLength(1)
  })

  it('falls back to a plain rate-limit message without an envelope', async () => {
    const fake = fakeFetch({ 'GET /api/things': { status: 429, text: '' } })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('GET', '/api/things')).rejects.toEqual(
      new ApiError('Too many requests.', 429),
    )
  })

  it('says when to try again for an upload still in progress (409 + Retry-After), with the request id (spec 005)', async () => {
    const fake = fakeFetch({
      'POST /api/content-items': {
        status: 409,
        headers: { 'Retry-After': '2', 'X-Request-Id': 'req-409' },
        json: { error: { code: 'CONFLICT', message: 'This upload is still in progress.' } },
      },
    })
    const failure = createTransport({ baseUrl: '', fetch: fake.fetch }).send('POST', '/api/content-items')
    await expect(failure).rejects.toEqual(new ApiError('This upload is still in progress. Try again in 2 s. (request req-409)', 409))
    await expect(failure).rejects.toMatchObject({ requestId: 'req-409', retryAfter: 2 })
  })

  it('ignores a Retry-After that is not a number of seconds', async () => {
    const fake = fakeFetch({ 'GET /api/things': { status: 429, headers: { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' }, text: '' } })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('GET', '/api/things')).rejects.toEqual(
      new ApiError('Too many requests.', 429),
    )
  })

  it('adds the request id to every error answer that has one, refusals included (spec 005, FR-004)', async () => {
    const fake = fakeFetch({
      'GET /api/a': { status: 500, headers: { 'X-Request-Id': 'r5' }, json: { error: { code: 'INTERNAL_ERROR', message: 'Internal error' } } },
      'GET /api/b': { status: 200, headers: { 'X-Request-Id': 'r2' }, json: { id: 1 } },
      'GET /api/c': { status: 400, headers: { 'X-Request-Id': 'r4' }, json: { error: { code: 'VALIDATION_ERROR', message: 'Name is required' } } },
    })
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.send('GET', '/api/a')).rejects.toEqual(new ApiError('Internal error (request r5)', 500))
    await expect(transport.request('GET', '/api/b', thing)).rejects.toEqual(
      new ApiError('The CMS server sent an unexpected answer ($.id: expected a string). (request r2)', 200),
    )
    const validation = transport.send('GET', '/api/c')
    await expect(validation).rejects.toEqual(new ApiError('Name is required (request r4)', 400))
    await expect(validation).rejects.toMatchObject({ requestId: 'r4' })
  })

  it('shows no request id when the answer has none', async () => {
    const fake = fakeFetch({ 'GET /api/c': { status: 409, json: { error: { code: 'CONFLICT', message: 'Already reserved' } } } })
    await expect(createTransport({ baseUrl: '', fetch: fake.fetch }).send('GET', '/api/c')).rejects.toEqual(
      new ApiError('Already reserved', 409),
    )
  })

  it('lets errors that are not decode errors through unchanged', async () => {
    const fake = fakeFetch({ 'GET /api/things': { json: {} } })
    const boom = (): never => {
      throw new RangeError('decoder bug')
    }
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.request('GET', '/api/things', boom)).rejects.toEqual(new RangeError('decoder bug'))
  })
})
