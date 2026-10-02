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

  it('lets errors that are not decode errors through unchanged', async () => {
    const fake = fakeFetch({ 'GET /api/things': { json: {} } })
    const boom = (): never => {
      throw new RangeError('decoder bug')
    }
    const transport = createTransport({ baseUrl: '', fetch: fake.fetch })
    await expect(transport.request('GET', '/api/things', boom)).rejects.toEqual(new RangeError('decoder bug'))
  })
})
